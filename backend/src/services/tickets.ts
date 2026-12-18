import { randomUUID } from "node:crypto";
import type { Database } from "../db/database.js";

interface TicketRow {
  status: string;
  id: string;
  session_id: string;
  subject: string;
  issue: string;
  username: string | null;
  transcript_consent: boolean;
  created_at: string | Date;
  updated_at: string | Date;
}

interface ReplyRow {
  id: string;
  external_message_id: string | null;
  author_type: "agent" | "user" | "system";
  body: string;
  created_at: string | Date;
}

function ticketView(row: TicketRow) {
  return {
    id: row.id,
    subject: row.subject,
    issue: row.issue,
    username: row.username,
    transcriptConsent: row.transcript_consent,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

export async function createTicket(
  database: Database,
  input: {
    sessionId: string;
    subject: string;
    issue: string;
    username?: string;
    transcriptConsent: boolean;
  },
) {
  const id = randomUUID();
  const inserted = await database.transaction(async (t) => {
    await t.query("select id from sessions where id=$1 for update", [
      input.sessionId,
    ]);
    const previous = await t.query<TicketRow>(
      "select * from tickets where status <> 'resolved' and session_id=$1 and subject=$2 and issue=$3 and transcript_consent=$4 and username is not distinct from $5 order by created_at desc limit 1",
      [
        input.sessionId,
        input.subject,
        input.issue,
        input.transcriptConsent,
        input.username ?? null,
      ],
    );
    if (previous.rowCount) return previous;
    return t.query<TicketRow>(
      `INSERT INTO tickets
      (id, session_id, subject, issue, username, transcript_consent, delivery_state)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending')
     RETURNING *`,
      [
        id,
        input.sessionId,
        input.subject,
        input.issue,
        input.username ?? null,
        input.transcriptConsent,
      ],
    );
  });
  let ticket = inserted.rows[0];
  if (!ticket) {
    throw new Error("Ticket insert returned no row");
  }

  return ticketView(ticket);
}

export async function getTicketReplies(
  database: Database,
  ticketId: string,
  sessionId: string,
) {
  const tickets = await database.query<TicketRow>(
    "SELECT * FROM tickets WHERE id = $1 AND session_id = $2",
    [ticketId, sessionId],
  );
  const ticket = tickets.rows[0];
  if (!ticket) {
    return null;
  }
  const replies = await database.query<ReplyRow>(
    `SELECT id, external_message_id, author_type, body, created_at
     FROM ticket_replies WHERE ticket_id = $1 ORDER BY created_at ASC`,
    [ticketId],
  );
  return {
    ticket: ticketView(ticket),
    replies: replies.rows.map((reply) => ({
      id: reply.id,
      externalMessageId: reply.external_message_id,
      authorType: reply.author_type,
      body: reply.body,
      createdAt: new Date(reply.created_at).toISOString(),
    })),
  };
}
