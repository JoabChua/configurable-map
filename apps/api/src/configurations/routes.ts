import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import {
  configurationSummarySchema,
  createConfigurationSchema,
  errorSchema,
  savedConfigurationSchema,
} from "@configurable-map/shared";
import type { ConfigurationService } from "./service";

const datasetParams = z.object({ datasetId: z.string() });
const idParams = z.object({ id: z.string() });
const tags = ["configurations"];
const security = [{ demoUser: [] }];

/** HTTP only: validate the request, call the service, choose a status code. */
export const configurationRoutes =
  (service: ConfigurationService): FastifyPluginAsyncZod =>
  async (app) => {
    app.get(
      "/datasets/:datasetId/configurations",
      {
        schema: {
          tags,
          security,
          summary: "List the default, your own and published configurations",
          params: datasetParams,
          response: { 200: z.array(configurationSummarySchema), 401: errorSchema, 404: errorSchema },
        },
      },
      async (request) => service.list(request.params.datasetId, request.user),
    );

    app.get(
      "/datasets/:datasetId/configurations/default",
      {
        schema: {
          tags,
          security,
          summary: "Get the dataset's default configuration",
          params: datasetParams,
          response: { 200: savedConfigurationSchema, 401: errorSchema, 404: errorSchema },
        },
      },
      async (request) => service.getDefault(request.params.datasetId),
    );

    app.post(
      "/datasets/:datasetId/configurations",
      {
        schema: {
          tags,
          security,
          summary: "Save a new private configuration",
          params: datasetParams,
          body: createConfigurationSchema,
          response: {
            201: savedConfigurationSchema,
            400: errorSchema,
            401: errorSchema,
            404: errorSchema,
            409: errorSchema,
          },
        },
      },
      async (request, reply) => {
        const created = service.create(request.params.datasetId, request.body, request.user);
        return reply.code(201).header("location", `/api/configurations/${created.id}`).send(created);
      },
    );

    app.get(
      "/configurations/:id",
      {
        schema: {
          tags,
          security,
          summary: "Open one configuration",
          description: "Returns 404 if it is private and belongs to someone else.",
          params: idParams,
          response: { 200: savedConfigurationSchema, 401: errorSchema, 404: errorSchema },
        },
      },
      async (request) => service.get(request.params.id, request.user),
    );

    app.post(
      "/configurations/:id/publish",
      {
        schema: {
          tags,
          security,
          summary: "Publish your configuration to all users",
          description: "Safe to repeat: publishing twice keeps the first publish date.",
          params: idParams,
          response: { 200: savedConfigurationSchema, 401: errorSchema, 403: errorSchema, 404: errorSchema },
        },
      },
      async (request) => service.publish(request.params.id, request.user),
    );
  };
