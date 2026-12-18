/**
 * Kalsada M2 backend — API-level acceptance tests (Hunter, QA).
 *
 * These tests boot REAL HTTP servers on ephemeral ports against file-backed
 * PGlite databases in temp directories (not in-process supertest mocks), so
 * they exercise the same network path a browser would: sockets, CORS,
 * rate limiting and process-restart persistence.
 *
 * Read-only with respect to product code. See final QA report for findings.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Express } from "express";
import { createApp } from "../../src/app.js";
import { loadConfig, type AppConfig } from "../../src/config.js";
import { createDatabase, type Database } from "../../src/db/database.js";
import { runMigrations } from "../../src/db/migrate.js";

interface RunningServer {
  baseUrl: string;
  server: Server;
  database: Database;
  app: Express;
}

const tempDirs: string[] = [];

function e2eConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    ...loadConfig({
      AI_MODE: "demo",
      WEB_ORIGIN: "http://localhost:5173",
      CHAT_IP_RATE_LIMIT: "100",
      CHAT_SESSION_RATE_LIMIT: "100",
      TICKET_IP_RATE_LIMIT: "100",
    }),
    ...overrides,
  };
}

async function startServer(config: AppConfig, dataDir: string): Promise<RunningServer> {
  const database = createDatabase({ ...config, pgliteDataDir: dataDir });
  await runMigrations(database);
  const app = await createApp({ config: { ...config, pgliteDataDir: dataDir }, database });
  const server = createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${address.port}`, server, database, app };
}

async function stopServer(running: RunningServer): Promise<void> {
  await new Promise<void>((resolve, reject) =>
    running.server.close((error) => (error ? reject(error) : resolve())),
  );
  await running.database.close();
}

async function postJson(baseUrl: string, path: string, body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

async function newServer(overrides: Partial<AppConfig> = {}): Promise<RunningServer> {
  const dir = await mkdtemp(join(tmpdir(), "kalsada-e2e-"));
  tempDirs.push(dir);
  return startServer(e2eConfig(overrides), dir);
}

afterEach(async () => {
  for (const dir of tempDirs.splice(0)) {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
});

describe("health and readiness over real HTTP", () => {
  let running: RunningServer;

  beforeEach(async () => {
    running = await newServer();
  });

  afterEach(async () => {
    await stopServer(running);
  });

  it("GET /api/health returns ok with security headers and no x-powered-by", async () => {
    const response = await fetch(`${running.baseUrl}/api/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "ok", service: "kalsada-backend" });
    expect(response.headers.get("x-powered-by")).toBeNull();
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("GET /api/ready reports ready in demo mode with no provider claims", async () => {
    const response = await fetch(`${running.baseUrl}/api/ready`);
    expect(response.status).toBe(200);
    const body = await response.json() as Record<string, unknown>;
    expect(body.status).toBe("ready");
    expect(body.mode).toBe("demo");
    expect((body.capabilities as Record<string, unknown>).demoChat).toBe(true);
    expect((body.capabilities as Record<string, unknown>).ragChat).toBe(false);
  });

  it("GET /api/ready reports not_ready in rag mode without providers", async () => {
    const rag = await newServer({ aiMode: "rag" });
    try {
      const response = await fetch(`${rag.baseUrl}/api/ready`);
      const body = await response.json() as Record<string, unknown>;
      expect(body.status).toBe("not_ready");
      expect((body.capabilities as Record<string, unknown>).demoChat).toBe(false);
      expect((body.capabilities as Record<string, unknown>).ragChat).toBe(false);
    } finally {
      await stopServer(rag);
    }
  });

  it("CORS allows the configured web origin and blocks 127.0.0.1 variant", async () => {
    const allowed = await fetch(`${running.baseUrl}/api/health`, {
      headers: { Origin: "http://localhost:5173" },
    });
    expect(allowed.status).toBe(200);
    expect(allowed.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");

    const blocked = await fetch(`${running.baseUrl}/api/health`, {
      headers: { Origin: "http://127.0.0.1:5173" },
    });
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toMatchObject({ error: { code: "ORIGIN_FORBIDDEN" } });

    const preflight = await fetch(`${running.baseUrl}/api/chat`, {
      method: "OPTIONS",
      headers: {
        Origin: "http://localhost:5173",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type",
      },
    });
    expect(preflight.status).toBe(204);
    expect(preflight.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
  });
});

describe("chat acceptance over real HTTP", () => {
  let running: RunningServer;

  beforeEach(async () => {
    running = await newServer();
  });

  afterEach(async () => {
    await stopServer(running);
  });

  it("answers the Tier 3 capacity question with a labeled demo answer citing the catalogue", async () => {
    const response = await postJson(running.baseUrl, "/api/chat", {
      message: "How many members can I deploy at Tier 3?",
    });
    expect(response.status).toBe(200);
    const body = await response.json() as Record<string, any>;
    expect(body.mode).toBe("demo");
    expect(body.status).toBe("answered");
    expect(body.answer).toContain("Demo answer");
    expect(body.answer).toContain("not live AI");
    expect(body.answer).toContain("7 active NPCs");
    expect(body.citations).toEqual([expect.objectContaining({ sourceId: "catalogue", section: "Hideout tier 3" })]);
    expect(body.sessionId).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.sessionToken).toMatch(/^[a-f0-9]{64}$/);
  });

  it("never claims live AI: scans demo answers for release date, drop odds and gang facts", async () => {
    const questions = [
      "When does the game release?",
      "What are the summon ticket drop odds?",
      "Tell me about Pulang Dragon",
      "What is Kalsada?",
    ];
    for (const question of questions) {
      const response = await postJson(running.baseUrl, "/api/chat", { message: question });
      expect(response.status).toBe(200);
      const body = await response.json() as Record<string, any>;
      expect(body.mode).toBe("demo");
      expect(body.answer.startsWith("Demo answer (local catalogue lookup, not live AI)")).toBe(true);
      expect(body.notice).toContain("not Gemini or RAG");
      expect(body.answer).not.toMatch(/\bGemini\b/);
      expect(body.answer).not.toMatch(/AI is answering|live AI responded/i);
    }

    const release = await (await postJson(running.baseUrl, "/api/chat", {
      message: "When does the game release?",
    })).json() as Record<string, any>;
    expect(release.answer).toContain("No release date has been confirmed");

    const odds = await (await postJson(running.baseUrl, "/api/chat", {
      message: "What are the drop odds for mythic gangs?",
    })).json() as Record<string, any>;
    expect(odds.answer).toMatch(/not confirmed|planned/i);
    expect(odds.answer).not.toMatch(/\d+%/);
  });

  it("rejects empty, oversized and malformed chat input with 400 and creates no session", async () => {
    for (const body of [
      {},
      { message: "" },
      { message: "   " },
      { message: "x".repeat(2001) },
      { message: "hi", sessionId: "abc" },
      { message: "hi", sessionToken: "0".repeat(64) },
      { message: "hi", sessionId: "00000000-0000-4000-8000-000000000000", sessionToken: "nothex" },
    ]) {
      const response = await postJson(running.baseUrl, "/api/chat", body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    }

    const malformed = await fetch(`${running.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{not json",
    });
    expect(malformed.status).toBe(400);
    expect(await malformed.json()).toMatchObject({ error: { code: "INVALID_JSON" } });

    const sessions = await running.database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM sessions");
    expect(sessions.rows[0]?.count).toBe(0);
  });

  it("returns a transparent 503 in rag mode without providers — no canned answer", async () => {
    const rag = await newServer({ aiMode: "rag" });
    try {
      const response = await postJson(rag.baseUrl, "/api/chat", { message: "What is Kalsada?" });
      expect(response.status).toBe(503);
      const body = await response.json() as Record<string, any>;
      expect(body.mode).toBe("rag");
      expect(body.status).toBe("unavailable");
      expect(body.error.code).toBe("RAG_PROVIDERS_UNAVAILABLE");
      expect(body.answer).toContain("No AI answer was generated");
      expect(body.citations).toEqual([]);
      expect(body.answer).not.toContain("13 gangs");
      const messages = await rag.database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM messages");
      expect(messages.rows[0]?.count).toBe(2);
    } finally {
      await stopServer(rag);
    }
  });

  it("enforces the per-IP and per-session chat rate limits with Retry-After", async () => {
    const limited = await newServer({ chatIpRateLimit: 3, chatSessionRateLimit: 2 });
    try {
      for (let index = 0; index < 3; index += 1) {
        const response = await postJson(limited.baseUrl, "/api/chat", { message: `Question ${index}` });
        expect(response.status).toBe(200);
      }
      const fourth = await postJson(limited.baseUrl, "/api/chat", { message: "One too many" });
      expect(fourth.status).toBe(429);
      expect(fourth.headers.get("retry-after")).toBeDefined();
      expect(await fourth.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });

      const relaxed = await newServer({ chatIpRateLimit: 100, chatSessionRateLimit: 2 });
      try {
        const first = await (await postJson(relaxed.baseUrl, "/api/chat", { message: "First" })).json() as Record<string, any>;
        const second = await postJson(relaxed.baseUrl, "/api/chat", {
          message: "Second",
          sessionId: first.sessionId,
          sessionToken: first.sessionToken,
        });
        expect(second.status).toBe(200);
        const third = await postJson(relaxed.baseUrl, "/api/chat", {
          message: "Third",
          sessionId: first.sessionId,
          sessionToken: first.sessionToken,
        });
        expect(third.status).toBe(429);
        expect(await third.json()).toMatchObject({ error: { code: "RATE_LIMITED" } });
      } finally {
        await stopServer(relaxed);
      }
    } finally {
      await stopServer(limited);
    }
  });

  it("returns 413 for an oversized JSON body (>32kb)", async () => {
    const response = await postJson(running.baseUrl, "/api/chat", { message: "x".repeat(40000) });
    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({ error: { code: "PAYLOAD_TOO_LARGE" } });
  });
});

describe("ticket acceptance over real HTTP", () => {
  let running: RunningServer;

  beforeEach(async () => {
    running = await newServer();
  });

  afterEach(async () => {
    await stopServer(running);
  });

  async function chatAndTicket(): Promise<{ sessionId: string; sessionToken: string; ticketId: string }> {
    const chat = await (await postJson(running.baseUrl, "/api/chat", {
      message: "I need help with my account",
    })).json() as Record<string, any>;
    const ticket = await (await postJson(running.baseUrl, "/api/tickets", {
      sessionId: chat.sessionId,
      sessionToken: chat.sessionToken,
      subject: "Account issue",
      issue: "I cannot log in.",
      transcriptConsent: true,
    })).json() as Record<string, any>;
    expect(ticket.ticket.status).toBe("open");
    return { sessionId: chat.sessionId, sessionToken: chat.sessionToken, ticketId: ticket.ticket.id };
  }

  it("opens a support ticket and serves its replies to the owner", async () => {
    const { sessionId, sessionToken, ticketId } = await chatAndTicket();
    const response = await fetch(`${running.baseUrl}/api/tickets/${ticketId}/replies`, {
      headers: { "X-Session-Id": sessionId, "X-Session-Token": sessionToken },
    });
    expect(response.status).toBe(200);
    const body = await response.json() as Record<string, any>;
    expect(body.ticket.id).toBe(ticketId);
    expect(body.ticket.status).toBe("open");
    expect(body.replies).toEqual([]);
  });

  it("denies ticket replies to a wrong token (401) and to another session (404) without leaking data", async () => {
    const { sessionId, ticketId } = await chatAndTicket();

    const wrongToken = await fetch(`${running.baseUrl}/api/tickets/${ticketId}/replies`, {
      headers: { "X-Session-Id": sessionId, "X-Session-Token": "f".repeat(64) },
    });
    expect(wrongToken.status).toBe(401);
    expect(await wrongToken.json()).toMatchObject({ error: { code: "SESSION_UNAUTHORIZED" } });

    const other = await (await postJson(running.baseUrl, "/api/chat", { message: "Hello" })).json() as Record<string, any>;
    const otherSession = await fetch(`${running.baseUrl}/api/tickets/${ticketId}/replies`, {
      headers: { "X-Session-Id": other.sessionId, "X-Session-Token": other.sessionToken },
    });
    expect(otherSession.status).toBe(404);
    const body = await otherSession.json() as Record<string, any>;
    expect(body.error.code).toBe("TICKET_NOT_FOUND");
    expect(JSON.stringify(body)).not.toContain(ticketId.replace(/-/g, "").slice(0, 8));
    expect(JSON.stringify(body)).not.toContain("Account issue");
  });

  it("rejects ticket creation with a wrong session token (401) and invalid input (400)", async () => {
    const chat = await (await postJson(running.baseUrl, "/api/chat", { message: "Hi" })).json() as Record<string, any>;
    const denied = await postJson(running.baseUrl, "/api/tickets", {
      sessionId: chat.sessionId,
      sessionToken: "e".repeat(64),
      subject: "Nope",
      issue: "Nope",
    });
    expect(denied.status).toBe(401);
    expect(await denied.json()).toMatchObject({ error: { code: "SESSION_UNAUTHORIZED" } });

    for (const body of [
      { sessionId: chat.sessionId, sessionToken: chat.sessionToken },
      { sessionId: chat.sessionId, sessionToken: chat.sessionToken, subject: "", issue: "x" },
      { sessionId: chat.sessionId, sessionToken: chat.sessionToken, subject: "s", issue: "" },
      { sessionId: "not-a-uuid", sessionToken: chat.sessionToken, subject: "s", issue: "i" },
    ]) {
      const response = await postJson(running.baseUrl, "/api/tickets", body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(await response.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    }

    const badHeaders = await fetch(`${running.baseUrl}/api/tickets/${chat.sessionId}/replies`, {
      headers: { "X-Session-Id": chat.sessionId },
    });
    expect(badHeaders.status).toBe(400);
  });
});

describe("session persistence across a real server restart", () => {
  it("keeps sessions, messages and tickets usable after the process restarts", async () => {
    const dir = await mkdtemp(join(tmpdir(), "kalsada-restart-"));
    tempDirs.push(dir);
    const config = e2eConfig({ pgliteDataDir: dir });

    const first = await startServer(config, dir);
    const chat = await (await postJson(first.baseUrl, "/api/chat", {
      message: "How many members can I deploy at Tier 3?",
    })).json() as Record<string, any>;
    const ticket = await (await postJson(first.baseUrl, "/api/tickets", {
      sessionId: chat.sessionId,
      sessionToken: chat.sessionToken,
      subject: "Restart persistence check",
      issue: "Does my ticket survive a server restart?",
      transcriptConsent: true,
    })).json() as Record<string, any>;
    const ticketId = ticket.ticket.id;
    await stopServer(first);

    const second = await startServer(config, dir);
    const reused = await postJson(second.baseUrl, "/api/chat", {
      message: "What is the Tier 2 capacity?",
      sessionId: chat.sessionId,
      sessionToken: chat.sessionToken,
    });
    expect(reused.status).toBe(200);
    const body = await reused.json() as Record<string, any>;
    expect(body.sessionId).toBe(chat.sessionId);
    expect(body.sessionToken).toBeUndefined();
    expect(body.answer).toContain("5 active NPCs");

    const replies = await fetch(`${second.baseUrl}/api/tickets/${ticketId}/replies`, {
      headers: { "X-Session-Id": chat.sessionId, "X-Session-Token": chat.sessionToken },
    });
    expect(replies.status).toBe(200);
    const replyBody = await replies.json() as Record<string, any>;
    expect(replyBody.ticket.id).toBe(ticketId);
    expect(replyBody.ticket.subject).toBe("Restart persistence check");

    const messages = await second.database.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM messages");
    expect(messages.rows[0]?.count).toBe(4);
    await stopServer(second);
  });
});
