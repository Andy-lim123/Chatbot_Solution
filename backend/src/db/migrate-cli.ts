import "dotenv/config";
import { loadConfig, safeErrorMessage, secretValues } from "../config.js";
import { createDatabase } from "./database.js";
import { runMigrations } from "./migrate.js";

const config = loadConfig();
const database = createDatabase(config);

try {
  const applied = await runMigrations(database);
  console.log(JSON.stringify({
    database: database.kind,
    applied,
    message: applied.length > 0 ? "Migrations applied" : "Migrations already up to date",
  }));
} catch (error) {
  console.error(`Migration failed: ${safeErrorMessage(error, secretValues(config))}`);
  process.exitCode = 1;
} finally {
  await database.close();
}
