import type { DatabaseSync } from "node:sqlite";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import Fastify from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { z } from "zod";
import { userSchema, type ApiErrorBody } from "@configurable-map/shared";
import { ConfigurationRepository } from "./configurations/repository";
import { configurationRoutes } from "./configurations/routes";
import { ConfigurationService } from "./configurations/service";
import { AppError } from "./errors";
import { createAuthenticate } from "./users/authenticate";
import { UserRepository } from "./users/repository";

/** Wires everything together. Takes the database so tests can pass an in-memory one. */
export async function buildApp(db: DatabaseSync, { logger = false } = {}) {
  const app = Fastify({ logger }).withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  const users = new UserRepository(db);
  const configurations = new ConfigurationService(new ConfigurationRepository(db));

  app.setErrorHandler((error, request, reply) => {
    const send = (status: number, body: ApiErrorBody) => reply.code(status).send(body);

    if (error instanceof AppError) {
      return send(error.statusCode, { code: error.code, message: error.message });
    }
    if (hasZodFastifySchemaValidationErrors(error)) {
      return send(400, {
        code: "VALIDATION_ERROR",
        message: "The request is not valid",
        details: error.validation.map((issue) => ({
          path: issue.instancePath,
          message: issue.message ?? "Invalid value",
        })),
      });
    }
    // Fastify's own client errors, such as malformed JSON.
    const { statusCode, message } = error as { statusCode?: number; message: string };
    if (statusCode && statusCode < 500) return send(statusCode, { code: "BAD_REQUEST", message });

    request.log.error(error);
    return send(500, { code: "INTERNAL_ERROR", message: "Something went wrong" });
  });

  await app.register(swagger, {
    openapi: {
      info: { title: "Configurable Map API", version: "1.0.0" },
      components: {
        securitySchemes: {
          demoUser: {
            type: "apiKey",
            in: "header",
            name: "X-User-Id",
            description: "Demo identity: alice, ben or chloe",
          },
        },
      },
    },
    transform: jsonSchemaTransform,
  });
  await app.register(swaggerUi, { routePrefix: "/api/docs" });

  app.get(
    "/api/users",
    { schema: { tags: ["demo"], summary: "List the demo users", response: { 200: z.array(userSchema) } } },
    async () => users.list(),
  );

  await app.register(
    async (secured) => {
      secured.addHook("onRequest", createAuthenticate(users));
      await secured.register(configurationRoutes(configurations));
    },
    { prefix: "/api" },
  );

  return app;
}
