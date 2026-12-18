import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import type { Database, DatabaseTransaction } from "../db/database.js";
import { HttpError } from "../middleware/errors.js";

export interface Session {
  id: string;
  tokenHash: string;
}

export interface SessionCredentials {
  sessionId?: string | undefined;
  sessionToken?: string | undefined;
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function hashesMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

export async function createSession(database: DatabaseTransaction): Promise<Session & { token: string }> {
  const id = randomUUID();
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  await database.query(
    "INSERT INTO sessions (id, token_hash) VALUES ($1, $2)",
    [id, tokenHash],
  );
  return { id, token, tokenHash };
}

export async function authenticateSession(
  database: Database | DatabaseTransaction,
  sessionId: string,
  sessionToken: string,
): Promise<Session> {
  const result = await database.query<{ id: string; token_hash: string }>(
    "SELECT id, token_hash FROM sessions WHERE id = $1",
    [sessionId],
  );
  const row = result.rows[0];
  if (!row || !hashesMatch(row.token_hash, hashToken(sessionToken))) {
    throw new HttpError(401, "SESSION_UNAUTHORIZED", "Session credentials are invalid");
  }
  await database.query("UPDATE sessions SET last_seen_at = now() WHERE id = $1", [sessionId]);
  return { id: row.id, tokenHash: row.token_hash };
}

export async function resolveSession(
  database: Database,
  credentials: SessionCredentials,
): Promise<Session & { token?: string; isNew: boolean }> {
  if (credentials.sessionId && credentials.sessionToken) {
    const session = await authenticateSession(database, credentials.sessionId, credentials.sessionToken);
    return { ...session, isNew: false };
  }
  const session = await createSession(database);
  return { ...session, isNew: true };
}
