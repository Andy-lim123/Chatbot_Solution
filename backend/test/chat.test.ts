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
  app = await createApp({
    config: testConfig({ chatIpRateLimit: 100, chatSessionRateLimit: 100 }),
    database,
  });
});

afterEach(async () => {
  await database.close();
});

describe("chat", () => {
  it("validates empty and oversized messages", async () => {
    const empty = await request(app).post("/api/chat").send({ message: "" }).expect(400);
    expect(empty.body.error.code).toBe("VALIDATION_ERROR");
    await request(app).post("/api/chat").send({ message: "x".repeat(2001) }).expect(400);
    const result = await database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM sessions");
    expect(result.rows[0]?.count).toBe(0);
  });

  it("labels demo answers and persists the new session and both messages", async () => {
    const response = await request(app)
      .post("/api/chat")
      .send({ message: "How many members can I deploy at Tier 3?" })
      .expect(200);
    expect(response.body.mode).toBe("demo");
    expect(response.body.status).toBe("answered");
    expect(response.body.answer).toContain("not live AI");
    expect(response.body.answer).toContain("7 active NPCs");
    expect(response.body.notice).toContain("not Gemini or RAG");
    expect(response.body.citations[0].sourceId).toBe("catalogue");
    expect(response.body.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.body.sessionToken).toMatch(/^[a-f0-9]{64}$/);

    const sessions = await database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM sessions");
    const messages = await database.query<{ role: string; mode: string; status: string }>(
      "SELECT role, mode, status FROM messages ORDER BY created_at, role",
    );
    expect(sessions.rows[0]?.count).toBe(1);
    expect(messages.rows).toHaveLength(2);
    expect(messages.rows.map((message) => message.role).sort()).toEqual(["assistant", "user"]);
    expect(messages.rows.every((message) => message.mode === "demo")).toBe(true);
  });

  it("reuses a session only with its secret token", async () => {
    const first = await request(app).post("/api/chat").send({ message: "Tell me about The Clowns" }).expect(200);
    await request(app).post("/api/chat").send({
      message: "What is the roster?",
      sessionId: first.body.sessionId,
      sessionToken: "0".repeat(64),
    }).expect(401);
    const second = await request(app).post("/api/chat").send({
      message: "What is the roster?",
      sessionId: first.body.sessionId,
      sessionToken: first.body.sessionToken,
    }).expect(200);
    expect(second.body.sessionId).toBe(first.body.sessionId);
    expect(second.body.sessionToken).toBeUndefined();
    const sessions = await database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM sessions");
    expect(sessions.rows[0]?.count).toBe(1);
  });

  it("returns a transparent unavailable response in RAG mode without a canned answer", async () => {
    const ragApp = await createApp({ config: testConfig({ aiMode: "rag" }), database });
    const response = await request(ragApp).post("/api/chat").send({ message: "What is Kalsada?" }).expect(503);
    expect(response.body.mode).toBe("rag");
    expect(response.body.status).toBe("unavailable");
    expect(response.body.error.code).toBe("RAG_PROVIDERS_UNAVAILABLE");
    expect(response.body.answer).toContain("No AI answer was generated");
    expect(response.body.citations).toEqual([]);
    const messages = await database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM messages");
    expect(messages.rows[0]?.count).toBe(2);
  });

  it("enables human escalation for support topics in demo mode", async () => {
    const response = await request(app).post("/api/chat").send({ message: "I need a refund" }).expect(200);
    expect(response.body.mode).toBe("demo");
    expect(response.body.needsHuman).toBe(true);
    expect(response.body.answer).toContain("Never share passwords");
  });

  it("enforces the per-IP chat rate limit", async () => {
    const limited = await createApp({
      config: testConfig({ chatIpRateLimit: 3, chatSessionRateLimit: 100 }),
      database,
    });
    for (let index = 0; index < 3; index += 1) {
      await request(limited).post("/api/chat").send({ message: `Question ${index}` }).expect(200);
    }
    const response = await request(limited).post("/api/chat").send({ message: "One too many" }).expect(429);
    expect(response.body.error.code).toBe("RATE_LIMITED");
    expect(response.headers["retry-after"]).toBeDefined();
  });

  it("enforces the per-session chat rate limit", async () => {
    const limited = await createApp({
      config: testConfig({ chatIpRateLimit: 100, chatSessionRateLimit: 2 }),
      database,
    });
    const first = await request(limited).post("/api/chat").send({ message: "First" }).expect(200);
    await request(limited).post("/api/chat").send({
      message: "Second",
      sessionId: first.body.sessionId,
      sessionToken: first.body.sessionToken,
    }).expect(200);
    await request(limited).post("/api/chat").send({
      message: "Third",
      sessionId: first.body.sessionId,
      sessionToken: first.body.sessionToken,
    }).expect(429);
  });
});
