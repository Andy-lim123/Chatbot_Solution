import { loadConfig, type AppConfig } from "../src/config.js";

export function testConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...loadConfig({ AI_MODE: "demo", WEB_ORIGIN: "http://localhost:5173" }),
    ...overrides,
  };
}
