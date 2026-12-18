import { Router } from "express";
import { z } from "zod";
import type { AppConfig } from "../config.js";
import type { Database } from "../db/database.js";
import { HttpError } from "../middleware/errors.js";
import { ipRateLimit, type RateLimiter } from "../middleware/rate-limit.js";
import { authenticateSession } from "../services/sessions.js";
import { createTicket, getTicketReplies } from "../services/tickets.js";

const createTicketInput = z.object({
  sessionId: z.string().uuid(),
  sessionToken: z.string().regex(/^[a-f0-9]{64}$/),
  subject: z.string().trim().min(1).max(160),
  issue: z.string().trim().min(1).max(4000),
  username: z.string().trim().min(1).max(80).optional(),
  transcriptConsent: z.boolean().default(false),
});

const sessionHeaders = z.object({
  sessionId: z.string().uuid(),
  sessionToken: z.string().regex(/^[a-f0-9]{64}$/),
});

function header(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" ? value : undefined;
}

export function ticketsRouter(
  config: AppConfig,
  database: Database,
  limiter: RateLimiter,
): Router {
  const router = Router();

  router.post(
    "/",
    ipRateLimit(
      limiter,
      "tickets",
      config.ticketIpRateLimit,
      config.rateLimitWindowMs,
    ),
    async (request, response) => {
      const input = createTicketInput.parse(request.body);
      const session = await authenticateSession(
        database,
        input.sessionId,
        input.sessionToken,
      );
      const ticket = await createTicket(database, {
        sessionId: session.id,
        subject: input.subject,
        issue: input.issue,
        ...(input.username ? { username: input.username } : {}),
        transcriptConsent: input.transcriptConsent,
      });
      response.status(201).json({
        ticket,
      });
    },
  );

  router.get("/:id/replies", async (request, response) => {
    const ticketId = z.string().uuid().parse(request.params.id);
    const credentials = sessionHeaders.parse({
      sessionId: header(request.headers["x-session-id"]),
      sessionToken: header(request.headers["x-session-token"]),
    });
    const session = await authenticateSession(
      database,
      credentials.sessionId,
      credentials.sessionToken,
    );
    const result = await getTicketReplies(database, ticketId, session.id);
    if (!result) {
      throw new HttpError(
        404,
        "TICKET_NOT_FOUND",
        "Ticket not found for this session",
      );
    }
    response.json(result);
  });

  router.post(
    "/:id/replies",
    ipRateLimit(
      limiter,
      "followup",
      config.chatSessionRateLimit,
      config.rateLimitWindowMs,
    ),
    async (req, res) => {
      const input = sessionHeaders.parse(req.body);
      const session = await authenticateSession(
        database,
        input.sessionId,
        input.sessionToken,
      );
      const body = z.string().trim().min(1).max(2000).parse(req.body.body);
      const saved = await database.query(
        "insert into ticket_replies(id,ticket_id,author_type,body) select gen_random_uuid(),id,'user',$3 from tickets where id=$1 and session_id=$2 and status <> 'resolved' returning id",
        [z.string().uuid().parse(req.params.id), session.id, body],
      );
      if (!saved.rowCount)
        throw new HttpError(
          404,
          "TICKET_NOT_FOUND",
          "No open ticket for this session",
        );
      res.json({ ok: true });
    },
  );
  return router;
}
