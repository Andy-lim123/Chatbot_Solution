import "dotenv/config";
import { loadConfig, safeErrorMessage, secretValues } from "../src/config.js";
import { createDatabase } from "../src/db/database.js";
import { Providers, type ProviderName, type ProviderStatus } from "../src/providers/index.js";

const config = loadConfig();
const providers = new Providers(config);
const database = createDatabase(config);

let databaseStatus: { configured: true; reachable: boolean; detail: string };
try {
  await database.query("SELECT 1");
  databaseStatus = {
    configured: true,
    reachable: true,
    detail: `${database.kind} accepted a connectivity query`,
  };
} catch (error) {
  databaseStatus = {
    configured: true,
    reachable: false,
    detail: safeErrorMessage(error, secretValues(config)),
  };
} finally {
  await database.close();
}

const providerStatuses = await providers.checkAvailability();
const report: Record<ProviderName | "database", ProviderStatus | typeof databaseStatus> = {
  database: databaseStatus,
  ...providerStatuses,
};
console.log(JSON.stringify(report, null, 2));
