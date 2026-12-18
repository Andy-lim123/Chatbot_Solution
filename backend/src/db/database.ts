import { PGlite, type Transaction as PGliteTransaction } from "@electric-sql/pglite";
import { Pool, type PoolClient } from "pg";
import type { AppConfig } from "../config.js";

export type SqlParameter = string | number | boolean | null | Uint8Array;

export interface QueryResult<T> {
  rows: T[];
  rowCount: number;
}

export interface DatabaseTransaction {
  query<T>(text: string, params?: SqlParameter[]): Promise<QueryResult<T>>;
  exec(text: string): Promise<void>;
}

export interface Database extends DatabaseTransaction {
  readonly kind: "pglite" | "postgres";
  transaction<T>(callback: (transaction: DatabaseTransaction) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function pgliteTransaction(client: PGlite | PGliteTransaction): DatabaseTransaction {
  return {
    async query<T>(text: string, params: SqlParameter[] = []) {
      const result = await client.query<T>(text, params);
      return {
        rows: result.rows as T[],
        rowCount: result.rowCount ?? result.affectedRows ?? result.rows.length,
      };
    },
    async exec(text: string) {
      await client.exec(text);
    },
  };
}

class PGliteDatabase implements Database {
  readonly kind = "pglite" as const;

  constructor(private readonly client: PGlite) {}

  query<T>(text: string, params: SqlParameter[] = []): Promise<QueryResult<T>> {
    return pgliteTransaction(this.client).query(text, params);
  }

  async exec(text: string): Promise<void> {
    await this.client.exec(text);
  }

  transaction<T>(callback: (transaction: DatabaseTransaction) => Promise<T>): Promise<T> {
    return this.client.transaction(async (transaction) =>
      callback(pgliteTransaction(transaction)),
    );
  }

  async close(): Promise<void> {
    await this.client.close();
  }
}

function postgresTransaction(client: Pool | PoolClient): DatabaseTransaction {
  return {
    async query<T>(text: string, params: SqlParameter[] = []) {
      const result = await client.query(text, params);
      return { rows: result.rows as T[], rowCount: result.rowCount ?? result.rows.length };
    },
    async exec(text: string) {
      await client.query(text);
    },
  };
}

class PostgresDatabase implements Database {
  readonly kind = "postgres" as const;
  private readonly pool: Pool;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    });
  }

  query<T>(text: string, params: SqlParameter[] = []): Promise<QueryResult<T>> {
    return postgresTransaction(this.pool).query(text, params);
  }

  async exec(text: string): Promise<void> {
    await postgresTransaction(this.pool).exec(text);
  }

  async transaction<T>(
    callback: (transaction: DatabaseTransaction) => Promise<T>,
  ): Promise<T> {
    const client = await this.pool.connect();
    const transaction = postgresTransaction(client);
    try {
      await client.query("BEGIN");
      const result = await callback(transaction);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}

export function createDatabase(config: AppConfig): Database {
  return config.databaseUrl
    ? new PostgresDatabase(config.databaseUrl)
    : new PGliteDatabase(new PGlite(config.pgliteDataDir));
}

export function createMemoryDatabase(): Database {
  return new PGliteDatabase(new PGlite());
}
