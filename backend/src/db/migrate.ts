import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { Database } from "./database.js";

const defaultMigrationDirectory = fileURLToPath(new URL("../../migrations/", import.meta.url));

interface AppliedMigration {
  version: string;
  name: string;
}

export async function runMigrations(
  database: Database,
  directory = defaultMigrationDirectory,
): Promise<string[]> {
  const files = (await readdir(directory))
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort();
  const applied: string[] = [];

  for (const file of files) {
    const version = file.split("_")[0];
    if (!version) {
      throw new Error(`Invalid migration filename: ${file}`);
    }
    const sql = await readFile(`${directory}/${file}`, "utf8");

    const didApply = await database.transaction(async (transaction) => {
      await transaction.query("SELECT pg_advisory_xact_lock(1847312901)");
      await transaction.exec(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
          version TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )
      `);
      const existing = await transaction.query<AppliedMigration>(
        "SELECT version, name FROM schema_migrations WHERE version = $1",
        [version],
      );
      if (existing.rows[0]) {
        if (existing.rows[0].name !== file) {
          throw new Error(`Migration ${version} was applied with a different filename`);
        }
        return false;
      }

      await transaction.exec(sql);
      await transaction.query(
        "INSERT INTO schema_migrations (version, name) VALUES ($1, $2)",
        [version, file],
      );
      return true;
    });

    if (didApply) {
      applied.push(file);
    }
  }

  return applied;
}
