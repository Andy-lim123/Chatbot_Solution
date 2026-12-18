import { resolve } from "node:path";
import { z } from "zod";

const optionalText = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().trim().optional(),
);

const environmentSchema = z.object({
  AI_MODE: z.enum(["rag", "demo", "demo-rag"]).default("rag"),
  GEMINI_API_KEY: optionalText,
  GEMINI_MODEL: z.string().trim().min(1).default("gemini-3.5-flash-lite"),
  GEMINI_EMBEDDING_MODEL: z.string().trim().min(1).default("gemini-embedding-001"),
  EMBEDDING_DIMENSION: z.coerce.number().int().positive().default(768),
  QDRANT_URL: optionalText,
  QDRANT_API_KEY: optionalText,
  QDRANT_COLLECTION: z.string().trim().min(1).default("kalsada_knowledge_768"),
  DATABASE_URL: optionalText,
  PGLITE_DATA_DIR: z.string().trim().min(1).default(".pglite"),
  SUPABASE_URL: optionalText,
  SUPABASE_SERVICE_ROLE_KEY: optionalText,
  SUPABASE_STORAGE_BUCKET: z.string().trim().min(1).default("kalsada-knowledge"),
  WEB_ORIGIN: z.string().trim().min(1)
    .default("http://localhost:5173,http://127.0.0.1:5173")
    .transform((value) => value.split(",").map((origin) => origin.trim()).filter(Boolean))
    .pipe(z.array(z.string().url()).min(1)),
  ADMIN_DEV_TOKEN: optionalText,
  CRAWL_ALLOWED_ORIGINS: optionalText,
  LOCAL_STORAGE_DIR: z.string().trim().min(1).default("data/storage"),
  INGESTION_BATCH_SIZE: z.coerce.number().int().min(1).max(32).default(8),
  RETIREMENT_GRACE_MS: z.coerce.number().int().nonnegative().default(300_000),
  INGEST_WORKER_SECRET: optionalText,
  PORT: z.coerce.number().int().min(1).max(65535).default(8787),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  CHAT_IP_RATE_LIMIT: z.coerce.number().int().positive().default(30),
  CHAT_SESSION_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  TICKET_IP_RATE_LIMIT: z.coerce.number().int().positive().default(10),
});

export interface AppConfig {
  aiMode: "rag" | "demo" | "demo-rag";
  geminiApiKey?: string;
  geminiModel: string;
  geminiEmbeddingModel: string;
  embeddingDimension: number;
  qdrantUrl?: string;
  qdrantApiKey?: string;
  qdrantCollection: string;
  databaseUrl?: string;
  pgliteDataDir: string;
  supabaseUrl?: string;
  supabaseServiceRoleKey?: string;
  supabaseStorageBucket: string;
  webOrigin: string;
  webOrigins: string[];
  adminDevToken?: string;
  crawlAllowedOrigins: string[];
  localStorageDir: string;
  ingestionBatchSize: number;
  retirementGraceMs: number;
  ingestWorkerSecret?: string;
  port: number;
  rateLimitWindowMs: number;
  chatIpRateLimit: number;
  chatSessionRateLimit: number;
  ticketIpRateLimit: number;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = environmentSchema.safeParse(env);
  if (!result.success) {
    const issues = result.error.issues
      .map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const value = result.data;
  return {
    aiMode: value.AI_MODE,
    ...(value.GEMINI_API_KEY ? { geminiApiKey: value.GEMINI_API_KEY } : {}),
    geminiModel: value.GEMINI_MODEL,
    geminiEmbeddingModel: value.GEMINI_EMBEDDING_MODEL,
    embeddingDimension: value.EMBEDDING_DIMENSION,
    ...(value.QDRANT_URL ? { qdrantUrl: value.QDRANT_URL } : {}),
    ...(value.QDRANT_API_KEY ? { qdrantApiKey: value.QDRANT_API_KEY } : {}),
    qdrantCollection: value.QDRANT_COLLECTION,
    ...(value.DATABASE_URL ? { databaseUrl: value.DATABASE_URL } : {}),
    pgliteDataDir: resolve(process.cwd(), value.PGLITE_DATA_DIR),
    ...(value.SUPABASE_URL ? { supabaseUrl: value.SUPABASE_URL } : {}),
    ...(value.SUPABASE_SERVICE_ROLE_KEY
      ? { supabaseServiceRoleKey: value.SUPABASE_SERVICE_ROLE_KEY }
      : {}),
    supabaseStorageBucket: value.SUPABASE_STORAGE_BUCKET,
    webOrigin: new URL(value.WEB_ORIGIN[0] ?? "http://localhost:5173").origin,
    webOrigins: value.WEB_ORIGIN.map((origin) => new URL(origin).origin),
    ...(value.ADMIN_DEV_TOKEN ? { adminDevToken: value.ADMIN_DEV_TOKEN } : {}),
    crawlAllowedOrigins: (value.CRAWL_ALLOWED_ORIGINS ?? "")
      .split(",").map((origin) => origin.trim()).filter(Boolean)
      .map((origin) => new URL(origin).origin),
    localStorageDir: resolve(process.cwd(), value.LOCAL_STORAGE_DIR),
    ingestionBatchSize: value.INGESTION_BATCH_SIZE,
    retirementGraceMs: value.RETIREMENT_GRACE_MS,
    ...(value.INGEST_WORKER_SECRET ? { ingestWorkerSecret: value.INGEST_WORKER_SECRET } : {}),
    port: value.PORT,
    rateLimitWindowMs: value.RATE_LIMIT_WINDOW_MS,
    chatIpRateLimit: value.CHAT_IP_RATE_LIMIT,
    chatSessionRateLimit: value.CHAT_SESSION_RATE_LIMIT,
    ticketIpRateLimit: value.TICKET_IP_RATE_LIMIT,
  };
}

export function secretValues(config: AppConfig): string[] {
  return [
    config.geminiApiKey,
    config.qdrantApiKey,
    config.databaseUrl,
    config.supabaseServiceRoleKey,
    config.ingestWorkerSecret,
    config.adminDevToken,
  ].filter((value): value is string => Boolean(value));
}

export function safeErrorMessage(error: unknown, secrets: string[] = []): string {
  const raw = error instanceof Error ? error.message : String(error);
  return secrets
    .filter((secret) => secret.length > 0)
    .reduce(
      (message, secret) => message.split(secret).join("[redacted]"),
      raw,
    )
    .slice(0, 500);
}
