import { mkdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { dirname, resolve } from "node:path";

const databasePath = process.env.HL_AI_DATABASE_PATH ??
  resolve(process.cwd(), "storage", "hl-ai.sqlite");

let database: DatabaseSync | undefined;

export function getDatabase(): DatabaseSync {
  if (!database) {
    mkdirSync(dirname(databasePath), { recursive: true });
    database = new DatabaseSync(databasePath);
  }

  return database;
}