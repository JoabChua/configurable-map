import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seed } from "./seed";

/**
 * The rules that must never be broken live in the database as well as in the service:
 * one default per dataset, no duplicate names per owner, and a default is always published.
 *
 * `config` is JSON because it is always read and written whole and nothing queries inside
 * it. On Postgres this column would become JSONB.
 */
const SCHEMA = `
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id   TEXT PRIMARY KEY,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS datasets (
    id   TEXT PRIMARY KEY,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS configurations (
    id             TEXT PRIMARY KEY,
    dataset_id     TEXT NOT NULL REFERENCES datasets(id),
    owner_id       TEXT REFERENCES users(id),
    name           TEXT NOT NULL,
    is_default     INTEGER NOT NULL DEFAULT 0 CHECK (is_default IN (0, 1)),
    visibility     TEXT NOT NULL DEFAULT 'private' CHECK (visibility IN ('private', 'published')),
    config         TEXT NOT NULL,
    schema_version INTEGER NOT NULL,
    created_at     TEXT NOT NULL,
    published_at   TEXT,
    CHECK (is_default = 0 OR (owner_id IS NULL AND visibility = 'published'))
  );

  CREATE UNIQUE INDEX IF NOT EXISTS one_default_per_dataset
    ON configurations (dataset_id) WHERE is_default = 1;

  CREATE UNIQUE INDEX IF NOT EXISTS unique_name_per_owner
    ON configurations (dataset_id, owner_id, name COLLATE NOCASE);
`;

/** Pass ":memory:" for a throwaway database, as the tests do. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  // EXTENDING: replace with versioned migrations once the tables need to change.
  db.exec(SCHEMA);
  seed(db);
  return db;
}
