import { retrieve } from "../rag/answer.js";
import { Router } from "express";
import { z } from "zod";
import { answerFromCatalogue, type DemoCitation } from "../catalogue/demo.js";
import type { Catalogue } from "../catalogue/load.js";
import type { AppConfig } from "../config.js";
import type { Database } from "../db/database.js";
import {
  enforceSessionRateLimit,
  ipRateLimit,
  type RateLimiter,
} from "../middleware/rate-limit.js";
import type { Providers } from "../providers/index.js";
import { saveMessage } from "../services/messages.js";
import { resolveSession } from "../services/sessions.js";

const chatInput = z
  .object({
    message: z.string().trim().min(1).max(2000),
    sessionId: z.string().uuid().optional(),
    sessionToken: z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .optional(),
  })
  .superRefine((value, context) => {
    if (Boolean(value.sessionId) !== Boolean(value.sessionToken)) {
      context.addIssue({
        code: "custom",
        message: "sessionId and sessionToken must be supplied together",
        path: ["sessionToken"],
      });
    }
  });

export function chatRouter(
  config: AppConfig,
  database: Database,
  providers: Providers,
  catalogue: Catalogue,
  limiter: RateLimiter,
): Router {
  const router = Router();
  router.use(
    ipRateLimit(
      limiter,
      "chat",
      config.chatIpRateLimit,
      config.rateLimitWindowMs,
    ),
  );

  router.post("/", async (request, response) => {
    const input = chatInput.parse(request.body);
    const session = await resolveSession(database, input);
    enforceSessionRateLimit(
      limiter,
      session.id,
      config.chatSessionRateLimit,
      config.rateLimitWindowMs,
      response,
    );
    await saveMessage(database, {
      sessionId: session.id,
      role: "user",
      content: input.message,
      mode: config.aiMode,
      status: "received",
    });

    const sessionFields = {
      sessionId: session.id,
      ...(session.token ? { sessionToken: session.token } : {}),
    };

    if (config.aiMode === "demo") {
      const demo = answerFromCatalogue(input.message, catalogue);
      const assistant = await saveMessage(database, {
        sessionId: session.id,
        role: "assistant",
        content: demo.answer,
        citations: demo.citations,
        mode: "demo",
        status: "answered",
      });
      response.json({
        ...sessionFields,
        mode: "demo" as const,
        status: "answered" as const,
        answer: demo.answer,
        citations: demo.citations,
        needsHuman: demo.needsHuman,
        notice: demo.notice,
        message: assistant,
      });
      return;
    }

    const missing = [
      ...(!providers.gemini.configuration().configured ? ["gemini"] : []),
      ...(!providers.qdrant.configuration().configured ? ["qdrant"] : []),
    ];
    if (!missing.length || config.aiMode === "demo-rag") {
      const result = await retrieve(database, config, input.message).catch(
        () => null,
      );
      if (result) {
        const mode = config.aiMode,
          status = result.needsHuman ? "unanswered" : "answered";
        const message = await saveMessage(database, {
          sessionId: session.id,
          role: "assistant",
          content: result.answer,
          citations: result.citations,
          mode,
          status,
        });
        response.json({ ...sessionFields, ...result, mode, status, message });
        return;
      }
    }
    const code = "RAG_PROVIDERS_UNAVAILABLE";
    const answer =
      missing.length > 0
        ? `Live RAG is unavailable because required provider configuration is missing: ${missing.join(", ")}. No AI answer was generated.`
        : "Retrieval is temporarily unavailable. No AI answer was generated.";
    const assistant = await saveMessage(database, {
      sessionId: session.id,
      role: "assistant",
      content: answer,
      mode: "rag",
      status: "unavailable",
    });
    response.status(503).json({
      ...sessionFields,
      mode: "rag" as const,
      status: "unavailable" as const,
      answer,
      citations: [] as DemoCitation[],
      needsHuman: true,
      message: assistant,
      error: { code, message: answer },
    });
  });

  return router;
}
