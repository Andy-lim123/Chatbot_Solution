import { afterEach, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import type { Express } from "express";
import { createApp } from "../src/app.js";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { runMigrations } from "../src/db/migrate.js";
import { testConfig } from "./helpers.js";

let database: Database;
let app: Express;

beforeEach(async () => {
  database = createMemoryDatabase();
  await runMigrations(database);
  app = await createApp({ config: testConfig(), database });
});

afterEach(async () => {
  await database.close();
});

describe("health and readiness", () => {
  it("reports health and security headers", async () => {
    const response = await request(app).get("/api/health").expect(200);
    expect(response.body).toEqual({ status: "ok", service: "kalsada-backend" });
    expect(response.headers["x-content-type-options"]).toBe("nosniff");
    expect(response.headers["x-frame-options"]).toBe("DENY");
  });

  it("reports demo readiness and unconfigured providers without claiming live access", async () => {
    const response = await request(app).get("/api/ready").expect(200);
    expect(response.body.status).toBe("ready");
    expect(response.body.mode).toBe("demo");
    expect(response.body.database.reachable).toBe(true);
    expect(response.body.providers.gemini).toMatchObject({ configured: false, reachable: null });
    expect(response.body.providers.qdrant).toMatchObject({ configured: false, reachable: null });
    expect(response.body.capabilities.ragChat).toBe(false);
  });

  it("allows only the configured browser origin", async () => {
    await request(app)
      .get("/api/health")
      .set("Origin", "http://localhost:5173")
      .expect("Access-Control-Allow-Origin", "http://localhost:5173")
      .expect(200);
    const denied = await request(app)
      .get("/api/health")
      .set("Origin", "https://attacker.example")
      .expect(403);
    expect(denied.body.error.code).toBe("ORIGIN_FORBIDDEN");
  });
});
