/**
 * Kalsada QA — inspect the live dev PGlite database AFTER stopping the backend.
 * Run: node backend/test/e2e/inspect-dev-db.mjs <ticketId>
 */
import { PGlite } from "@electric-sql/pglite";
import { resolve } from "node:path";

const ticketId = process.argv[2];
const dataDir = resolve(process.cwd(), ".pglite");
const db = new PGlite(dataDir);

const ticket = await db.query(
  "SELECT id, subject, delivery_state, LEFT(delivery_error, 90) AS reason, transcript_consent FROM tickets WHERE id = $1",
  [ticketId],
);
const counts = await db.query(
  `SELECT
     (SELECT COUNT(*)::int FROM sessions) AS sessions,
     (SELECT COUNT(*)::int FROM messages) AS messages,
     (SELECT COUNT(*)::int FROM tickets) AS tickets,
     (SELECT COUNT(*)::int FROM ticket_replies) AS ticket_replies`,
);
const liveSession = ticket.rows[0]
  ? await db.query(
      `SELECT s.id, COUNT(m.id)::int AS message_count,
              MAX(CASE WHEN m.role='user' THEN m.content END) AS last_user_msg
       FROM sessions s JOIN messages m ON m.session_id = s.id
       WHERE s.id = (SELECT session_id FROM tickets WHERE id = $1)
       GROUP BY s.id`,
      [ticketId],
    )
  : { rows: [] };

console.log(JSON.stringify({ ticketId, ticket: ticket.rows[0] ?? null, counts: counts.rows[0], sessionForTicket: liveSession.rows[0] ?? null }, null, 2));
await db.close();
