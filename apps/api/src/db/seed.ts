import type { DatabaseSync } from "node:sqlite";
import { CONFIG_SCHEMA_VERSION, configurationSchema, type Configuration } from "@configurable-map/shared";

export const LANDSCAPE_TREES = "landscape-trees";

/** Stand-ins for real accounts. See users/authenticate.ts. */
const USERS = [
  { id: "alice", name: "Alice" },
  { id: "ben", name: "Ben" },
  { id: "chloe", name: "Chloe" },
];

/** The starter app's sample styling, with a fuller set of table columns. */
const DEFAULT_CONFIG: Configuration = {
  symbolConfig: {
    color: {
      field: "Leaf_Area",
      stops: [
        { value: 10, color: "#ffffff" },
        { value: 40000, color: "#00fd00" },
      ],
    },
    size: {
      field: "Leaf_Bmass",
      stops: [
        { value: 0, size: 5 },
        { value: 700, size: 40 },
      ],
    },
  },
  tableConfig: {
    columns: ["Cmn_Name", "Sci_Name", "Condition", "Height", "Leaf_Area", "Leaf_Bmass"],
  },
};

/** Safe to run on every start: existing rows are left alone. */
export function seed(db: DatabaseSync) {
  const insertUser = db.prepare("INSERT OR IGNORE INTO users (id, name) VALUES (?, ?)");
  for (const user of USERS) insertUser.run(user.id, user.name);

  db.prepare("INSERT OR IGNORE INTO datasets (id, name) VALUES (?, ?)").run(LANDSCAPE_TREES, "Landscape Trees");

  const now = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO configurations
       (id, dataset_id, owner_id, name, is_default, visibility, config, schema_version, created_at, published_at)
     VALUES (?, ?, NULL, ?, 1, 'published', ?, ?, ?, ?)`,
  ).run(
    "default-landscape-trees",
    LANDSCAPE_TREES,
    "Standard view",
    JSON.stringify(configurationSchema.parse(DEFAULT_CONFIG)),
    CONFIG_SCHEMA_VERSION,
    now,
    now,
  );
}
