import "dotenv/config";
import { createServer } from "node:http";
import { createApp } from "./app.js";
import { loadConfig, safeErrorMessage, secretValues } from "./config.js";
import { createDatabase } from "./db/database.js";
import { runMigrations } from "./db/migrate.js";

const config = loadConfig();
const database = createDatabase(config);

try {
  await runMigrations(database);
  const app = await createApp({ config, database });
  const server = createServer(app);
  server.listen(config.port, "127.0.0.1", () => {
    console.log(`Kalsada backend listening on http://localhost:${config.port} (mode=${config.aiMode}, database=${database.kind})`);
  });

  const shutdown = () => {
    server.close(async () => {
      await database.close();
      process.exit(0);
    });
  };
  process.once("SIGTERM", shutdown);
  process.once("SIGINT", shutdown);
} catch (error) {
  console.error(`Server startup failed: ${safeErrorMessage(error, secretValues(config))}`);
  await database.close();
  process.exitCode = 1;
}

