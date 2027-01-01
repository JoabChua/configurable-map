import type { DatabaseSync } from "node:sqlite";
import type { ConfigurationSummary, SavedConfiguration } from "@configurable-map/shared";

type SummaryRow = {
  id: string;
  dataset_id: string;
  owner_id: string | null;
  owner_name: string | null;
  name: string;
  is_default: number;
  visibility: ConfigurationSummary["visibility"];
  created_at: string;
  published_at: string | null;
};
type Row = SummaryRow & { config: string; schema_version: number };

export type NewConfiguration = Pick<SavedConfiguration, "id" | "datasetId" | "name" | "config" | "schemaVersion" | "createdAt"> & {
  ownerId: string;
};

const SUMMARY_COLUMNS = `
  c.id, c.dataset_id, c.owner_id, u.name AS owner_name, c.name,
  c.is_default, c.visibility, c.created_at, c.published_at`;
const FROM = "FROM configurations c LEFT JOIN users u ON u.id = c.owner_id";

const toSummary = (row: SummaryRow): ConfigurationSummary => ({
  id: row.id,
  datasetId: row.dataset_id,
  name: row.name,
  owner: row.owner_id === null ? null : { id: row.owner_id, name: row.owner_name ?? row.owner_id },
  isDefault: row.is_default === 1,
  visibility: row.visibility,
  createdAt: row.created_at,
  publishedAt: row.published_at,
});

// EXTENDING: when CONFIG_SCHEMA_VERSION goes up, upgrade older rows here so that
// the rest of the app only ever sees the current shape.
const toSaved = (row: Row): SavedConfiguration => ({
  ...toSummary(row),
  schemaVersion: row.schema_version,
  config: JSON.parse(row.config),
});

/** The only file that knows configurations are stored in SQLite. */
export class ConfigurationRepository {
  constructor(private readonly db: DatabaseSync) {}

  datasetExists(datasetId: string): boolean {
    return this.db.prepare("SELECT 1 FROM datasets WHERE id = ?").get(datasetId) !== undefined;
  }

  listVisible(datasetId: string, userId: string): ConfigurationSummary[] {
    const rows = this.db
      .prepare(
        `SELECT ${SUMMARY_COLUMNS} ${FROM}
         WHERE c.dataset_id = ? AND (c.visibility = 'published' OR c.owner_id = ?)
         ORDER BY c.is_default DESC, c.created_at DESC`,
      )
      .all(datasetId, userId) as SummaryRow[];
    return rows.map(toSummary);
  }

  findDefault(datasetId: string): SavedConfiguration | undefined {
    return this.findOne("c.dataset_id = ? AND c.is_default = 1", datasetId);
  }

  findById(id: string): SavedConfiguration | undefined {
    return this.findOne("c.id = ?", id);
  }

  /** Returns false if this owner already has a configuration with the same name. */
  insert(item: NewConfiguration): boolean {
    const result = this.db
      .prepare(
        `INSERT INTO configurations
           (id, dataset_id, owner_id, name, config, schema_version, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (dataset_id, owner_id, name COLLATE NOCASE) DO NOTHING`,
      )
      .run(
        item.id,
        item.datasetId,
        item.ownerId,
        item.name,
        JSON.stringify(item.config),
        item.schemaVersion,
        item.createdAt,
      );
    return Number(result.changes) === 1;
  }

  /** Does nothing if already published, so the first publish date is kept. */
  markPublished(id: string, publishedAt: string): void {
    this.db
      .prepare(
        "UPDATE configurations SET visibility = 'published', published_at = ? WHERE id = ? AND visibility = 'private'",
      )
      .run(publishedAt, id);
  }

  private findOne(where: string, value: string): SavedConfiguration | undefined {
    const row = this.db
      .prepare(`SELECT ${SUMMARY_COLUMNS}, c.config, c.schema_version ${FROM} WHERE ${where}`)
      .get(value) as Row | undefined;
    return row && toSaved(row);
  }
}
