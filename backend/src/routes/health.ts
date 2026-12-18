import { Router } from "express";
import type { AppConfig } from "../config.js";
import type { Database } from "../db/database.js";
import type { Providers } from "../providers/index.js";

export function healthRouter(config: AppConfig, database: Database, providers: Providers): Router {
  const router = Router();

  router.get("/health", (_request, response) => {
    response.json({ status: "ok", service: "kalsada-backend" });
  });

  router.get("/ready", async (_request, response) => {
    let databaseReady = false;
    let databaseDetail = "";
    try {
      await database.query("SELECT 1");
      databaseReady = true;
      databaseDetail = `${database.kind} connectivity check passed`;
    } catch {
      databaseDetail = "Database connectivity check failed";
    }

    const providerState = providers.configuration();
    const ragProvidersConfigured = providerState.gemini.configured && providerState.qdrant.configured;
    const demoReady = config.aiMode === "demo" && databaseReady;
    response.json({
      status: demoReady || (databaseReady && (config.aiMode==="demo-rag" || ragProvidersConfigured)) ? "ready" : "not_ready",
      mode: config.aiMode,
      database: { configured: true, reachable: databaseReady, detail: databaseDetail },
      providers: providerState,
      capabilities: {
        demoChat: config.aiMode === "demo" && databaseReady,
        ragChat: databaseReady && (config.aiMode==="demo-rag" || (config.aiMode==="rag" && ragProvidersConfigured)),
        ragDetail: config.aiMode === "rag" && !ragProvidersConfigured
          ? "Gemini and Qdrant must be configured; live RAG is unavailable"
          : "Provider connectivity and active sources require separate verification",
      },
    });
  });

  return router;
}

