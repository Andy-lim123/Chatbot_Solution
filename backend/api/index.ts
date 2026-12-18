import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { createDatabase } from "../src/db/database.js";

const config = loadConfig();
if (
  !config.databaseUrl ||
  !config.supabaseUrl ||
  !config.supabaseServiceRoleKey ||
  config.aiMode !== "rag" ||
  !config.geminiApiKey ||
  !config.qdrantUrl ||
  config.adminDevToken
) {
  throw Error("Missing production settings or development token enabled");
}
export default await createApp({ config, database: createDatabase(config) });
