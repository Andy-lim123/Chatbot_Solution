import { randomUUID } from "node:crypto";
import type { Database, DatabaseTransaction } from "../db/database.js";
import { validateCitations, type Citation } from "../knowledge/citations.js";

export type MessageMode = "demo" | "demo-rag" | "rag" | "system";

export interface StoredMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations: Citation[];
  mode: MessageMode;
  status: string;
  createdAt: string;
}

interface MessageRow {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  citations: unknown;
  mode: MessageMode;
  status: string;
  created_at: string | Date;
}

function mapMessage(row: MessageRow): StoredMessage {
  return {
    id: row.id,
    role: row.role,
    content: row.content,
    citations: validateCitations(
      typeof row.citations === "string" ? JSON.parse(row.citations) : row.citations,
    ),
    mode: row.mode,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function saveMessage(
  database: Database | DatabaseTransaction,
  input: {
    sessionId: string;
    role: "user" | "assistant" | "system";
    content: string;
    citations?: Citation[];
    mode: MessageMode;
    status: string;
  },
): Promise<StoredMessage> {
  const result = await database.query<MessageRow>(
    `INSERT INTO messages (id, session_id, role, content, citations, mode, status)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
     RETURNING id, role, content, citations, mode, status, created_at`,
    [
      randomUUID(),
      input.sessionId,
      input.role,
      input.content,
      JSON.stringify(input.citations ?? []),
      input.mode,
      input.status,
    ],
  );
  const row = result.rows[0];
  if (!row) {
    throw new Error("Message insert returned no row");
  }
  return mapMessage(row);
}
