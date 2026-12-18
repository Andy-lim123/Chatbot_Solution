import { createHash } from "node:crypto";
import type { AppConfig } from "../config.js";
import type { Database } from "../db/database.js";
import type { ActiveVersionFilter, Embedder, VectorPoint, VectorSearchResult, VectorStore } from "../knowledge/types.js";

export function deterministicPointId(documentId: string, versionId: string, chunkHash: string): string {
  const hash = createHash("sha256").update(`${documentId}/${versionId}/${chunkHash}`).digest();
  const bytes = Uint8Array.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = Buffer.from(bytes).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function toVectorPoint(chunk: Omit<VectorPoint, "pointId" | "vector" | "embeddingModel" | "storeKey">, vector: number[], embedder: Embedder): VectorPoint {
  const chunkHash = chunk.contentHash;
  return {
    ...chunk,
    pointId: deterministicPointId(chunk.documentId, chunk.versionId, chunkHash),
    vector,
    embeddingModel: embedder.model,
    storeKey: embedder.identity,
  };
}

interface LocalVectorRow {
  point_id: string;
  document_id: string;
  canonical_key: string;
  version_id: string;
  source_title: string;
  citation_url: string | null;
  section: string | null;
  page: number | null;
  text: string;
  vector: unknown;
}

function cosine(left: number[], right: number[]): number {
  let dot = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index] ?? 0;
    const b = right[index] ?? 0;
    dot += a * b;
    leftMagnitude += a * a;
    rightMagnitude += b * b;
  }
  return leftMagnitude && rightMagnitude ? dot / Math.sqrt(leftMagnitude * rightMagnitude) : 0;
}

export class LocalDemoVectorStore implements VectorStore {
  readonly kind = "local-demo" as const;
  constructor(private readonly database: Database, private readonly embedder: Embedder) {}
  get identity(): string { return this.embedder.identity; }
  async ensureReady(): Promise<void> {}

  async upsert(points: VectorPoint[]): Promise<void> {
    for (const point of points) {
      if (point.storeKey !== this.identity || point.vector.length !== 768) {
        throw new Error("Refusing to mix vector dimensions or embedder identities");
      }
      await this.database.query(
        `INSERT INTO knowledge_vectors
          (point_id, store_key, document_id, version_id, canonical_key, source_title, source_type,
           visibility, citation_url, section, page, text, chunk_index, content_hash, embedding_model, vector)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16::jsonb)
         ON CONFLICT (point_id) DO UPDATE SET vector = EXCLUDED.vector,
           text = EXCLUDED.text, content_hash = EXCLUDED.content_hash`,
        [point.pointId, point.storeKey, point.documentId, point.versionId, point.canonicalKey,
          point.sourceTitle, point.sourceType, point.visibility, point.citationUrl, point.section,
          point.page, point.text, point.chunkIndex, point.contentHash, point.embeddingModel,
          JSON.stringify(point.vector)],
      );
    }
  }

  async search(vector: number[], active: ActiveVersionFilter, limit: number, threshold: number): Promise<VectorSearchResult[]> {
    if (active.versionIds.length === 0) return [];
    const placeholders = active.versionIds.map((_id, index) => `$${index + 2}`).join(",");
    const result = await this.database.query<LocalVectorRow>(
      `SELECT point_id, document_id, canonical_key, version_id, source_title, citation_url,
        section, page, text, vector FROM knowledge_vectors
       WHERE store_key = $1 AND visibility = 'public' AND version_id IN (${placeholders})`,
      [this.identity, ...active.versionIds],
    );
    return result.rows.map((row) => {
      const stored = typeof row.vector === "string" ? JSON.parse(row.vector) as number[] : row.vector as number[];
      return {
        pointId: row.point_id,
        documentId: row.document_id,
        canonicalKey: row.canonical_key,
        versionId: row.version_id,
        score: cosine(vector, stored),
        text: row.text,
        citation: {
          sourceId: row.point_id,
          title: row.source_title,
          url: row.citation_url,
          section: row.section ?? (row.page ? `Page ${row.page}` : null),
          versionId: row.version_id,
        },
      };
    }).filter((row) => row.score >= threshold)
      .sort((left, right) => right.score - left.score).slice(0, limit);
  }

  async countVersion(versionId: string): Promise<number> {
    const result = await this.database.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM knowledge_vectors WHERE version_id = $1 AND store_key = $2",
      [versionId, this.identity],
    );
    return result.rows[0]?.count ?? 0;
  }

  async deleteVersion(versionId: string): Promise<void> {
    await this.database.query("DELETE FROM knowledge_vectors WHERE version_id = $1 AND store_key = $2", [versionId, this.identity]);
  }
}

export class QdrantVectorStore implements VectorStore {
  readonly kind = "qdrant" as const;
  constructor(private readonly config: AppConfig, private readonly embedder: Embedder) {
    if (!config.qdrantUrl) throw new Error("QDRANT_URL is required for Qdrant");
  }
  get identity(): string { return this.embedder.identity; }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    const base = this.config.qdrantUrl!.replace(/\/$/, "");
    const response = await fetch(`${base}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(this.config.qdrantApiKey ? { "api-key": this.config.qdrantApiKey } : {}),
        ...init.headers,
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new Error(`Qdrant returned HTTP ${response.status}`);
    return response.status === 204 ? null : response.json();
  }

  async ensureReady(): Promise<void> {
    const collection = this.config.qdrantCollection;
    try {
      await this.request(`/collections/${collection}`);
    } catch {
      await this.request(`/collections/${collection}`, {
        method: "PUT",
        body: JSON.stringify({ vectors: { size: 768, distance: "Cosine" } }),
      });
    }
    for (const [field, schema] of [["document_id", "keyword"], ["version_id", "keyword"], ["visibility", "keyword"], ["store_key", "keyword"]] as const) {
      await this.request(`/collections/${collection}/index`, {
        method: "PUT",
        body: JSON.stringify({ field_name: field, field_schema: schema, wait: true }),
      }).catch((error: unknown) => {
        if (!(error instanceof Error && error.message.includes("409"))) throw error;
      });
    }
  }

  async upsert(points: VectorPoint[]): Promise<void> {
    if (points.some((point) => point.storeKey !== this.identity || point.vector.length !== 768)) {
      throw new Error("Refusing to mix vector dimensions or embedder identities");
    }
    await this.request(`/collections/${this.config.qdrantCollection}/points?wait=true`, {
      method: "PUT",
      body: JSON.stringify({ points: points.map((point) => ({
        id: point.pointId,
        vector: point.vector,
        payload: {
          store_key: point.storeKey,
          document_id: point.documentId,
          version_id: point.versionId,
          canonical_key: point.canonicalKey,
          source_title: point.sourceTitle,
          source_type: point.sourceType,
          visibility: point.visibility,
          citation_url: point.citationUrl,
          section: point.section,
          page: point.page,
          text: point.text,
          chunk_index: point.chunkIndex,
          content_hash: point.contentHash,
          embedding_model: point.embeddingModel,
        },
      })) }),
    });
  }

  async search(vector: number[], active: ActiveVersionFilter, limit: number, threshold: number): Promise<VectorSearchResult[]> {
    if (active.versionIds.length === 0) return [];
    const response = await this.request(`/collections/${this.config.qdrantCollection}/points/query`, {
      method: "POST",
      body: JSON.stringify({
        query: vector,
        limit,
        score_threshold: threshold,
        with_payload: true,
        filter: { must: [
          { key: "store_key", match: { value: this.identity } },
          { key: "visibility", match: { value: "public" } },
          { key: "version_id", match: { any: active.versionIds } },
        ] },
      }),
    });
    const root = response as { result?: { points?: Array<{ id: string; score: number; payload?: Record<string, unknown> }> } };
    return (root.result?.points ?? []).map((point) => {
      const payload = point.payload ?? {};
      const versionId = String(payload.version_id);
      if (!active.versionIds.includes(versionId) || payload.visibility !== "public") {
        throw new Error("Qdrant returned a point outside the active public snapshot");
      }
      return {
        pointId: String(point.id),
        documentId: String(payload.document_id),
        canonicalKey: String(payload.canonical_key),
        versionId,
        score: point.score,
        text: String(payload.text),
        citation: {
          sourceId: String(point.id),
          title: String(payload.source_title),
          url: typeof payload.citation_url === "string" ? payload.citation_url : null,
          section: typeof payload.section === "string" ? payload.section : null,
          versionId,
        },
      };
    });
  }

  async countVersion(versionId: string): Promise<number> {
    const response = await this.request(`/collections/${this.config.qdrantCollection}/points/count`, {
      method: "POST",
      body: JSON.stringify({ exact: true, filter: { must: [
        { key: "store_key", match: { value: this.identity } },
        { key: "version_id", match: { value: versionId } },
      ] } }),
    });
    return Number((response as { result?: { count?: number } }).result?.count ?? 0);
  }

  async deleteVersion(versionId: string): Promise<void> {
    await this.request(`/collections/${this.config.qdrantCollection}/points/delete?wait=true`, {
      method: "POST",
      body: JSON.stringify({ filter: { must: [
        { key: "store_key", match: { value: this.identity } },
        { key: "version_id", match: { value: versionId } },
      ] } }),
    });
  }
}

export function createVectorStore(config: AppConfig, database: Database, embedder: Embedder): VectorStore {
  return config.qdrantUrl ? new QdrantVectorStore(config, embedder) : new LocalDemoVectorStore(database, embedder);
}


