import type { FastifyRequest } from "fastify";
import type { User } from "@configurable-map/shared";
import { unauthenticated } from "../errors";
import type { UserRepository } from "./repository";

declare module "fastify" {
  interface FastifyRequest {
    user: User;
  }
}

/**
 * DEMO ONLY: trusts the X-User-Id header, so anyone can act as anyone.
 *
 * EXTENDING: verify an OIDC access token here and look the user up by its subject claim.
 * Everything downstream reads `request.user`, so no route or service would change.
 */
export const createAuthenticate = (users: UserRepository) => async (request: FastifyRequest) => {
  const id = request.headers["x-user-id"];
  const user = typeof id === "string" ? users.find(id) : undefined;
  if (!user) throw unauthenticated();
  request.user = user;
};
