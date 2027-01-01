import { randomUUID } from "node:crypto";
import {
  CONFIG_SCHEMA_VERSION,
  type ConfigurationSummary,
  type CreateConfiguration,
  type SavedConfiguration,
  type User,
} from "@configurable-map/shared";
import { conflict, forbidden, notFound } from "../errors";
import type { ConfigurationRepository } from "./repository";

/**
 * Who may see and do what. This file knows nothing about HTTP or SQL.
 *
 * EXTENDING:
 * - Update/delete: reuse the owner check in `publish`. Decide first what happens to people
 *   already using a published configuration; today it can never change underneath them.
 * - Sharing with named people: add a configuration_shares table, then extend `canView`
 *   and the matching WHERE clause in `listVisible`.
 */
export class ConfigurationService {
  constructor(private readonly repository: ConfigurationRepository) {}

  list(datasetId: string, user: User): ConfigurationSummary[] {
    this.requireDataset(datasetId);
    return this.repository.listVisible(datasetId, user.id);
  }

  getDefault(datasetId: string): SavedConfiguration {
    this.requireDataset(datasetId);
    const found = this.repository.findDefault(datasetId);
    if (!found) throw notFound("Default configuration");
    return found;
  }

  get(id: string, user: User): SavedConfiguration {
    const found = this.repository.findById(id);
    // 404 rather than 403, so a private configuration's existence is not revealed.
    if (!found || !this.canView(found, user)) throw notFound("Configuration");
    return found;
  }

  create(datasetId: string, input: CreateConfiguration, user: User): SavedConfiguration {
    this.requireDataset(datasetId);
    const id = randomUUID();
    const inserted = this.repository.insert({
      id,
      datasetId,
      ownerId: user.id,
      name: input.name,
      config: input.config,
      schemaVersion: CONFIG_SCHEMA_VERSION,
      createdAt: new Date().toISOString(),
    });
    if (!inserted) throw conflict(`You already have a configuration named "${input.name}"`);
    return this.get(id, user);
  }

  publish(id: string, user: User): SavedConfiguration {
    const found = this.get(id, user);
    if (found.owner?.id !== user.id) throw forbidden("Only the owner can publish a configuration");
    this.repository.markPublished(id, new Date().toISOString());
    return this.get(id, user);
  }

  private canView(item: SavedConfiguration, user: User): boolean {
    return item.visibility === "published" || item.owner?.id === user.id;
  }

  private requireDataset(datasetId: string): void {
    if (!this.repository.datasetExists(datasetId)) throw notFound("Dataset");
  }
}
