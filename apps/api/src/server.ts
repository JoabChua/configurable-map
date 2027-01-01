import { fileURLToPath } from "node:url";
import { buildApp } from "./app";
import { openDatabase } from "./db/database";

const databasePath = process.env.DATABASE_PATH ?? fileURLToPath(new URL("../data/app.db", import.meta.url));
const port = Number(process.env.PORT ?? 3001);

const app = await buildApp(openDatabase(databasePath), { logger: true });
await app.listen({ port, host: "127.0.0.1" });
app.log.info(`API docs: http://localhost:${port}/api/docs`);
