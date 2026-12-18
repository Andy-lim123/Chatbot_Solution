import type { Citation } from "./citations.js";

export type KnowledgeSourceType = "website" | "pdf" | "text" | "markdown" | "docx";
export type KnowledgeVisibility = "public" | "private";

export interface ExtractedSection {
  text: string;
  page: number | null;
  section: string | null;
  citationUrl: string | null;
}

export interface KnowledgeChunk extends ExtractedSection {
  documentId: string;
  versionId: string;
  canonicalKey: string;
  sourceTitle: string;
  sourceType: KnowledgeSourceType;
  visibility: KnowledgeVisibility;
  chunkIndex: number;
  contentHash: string;
}

export interface VectorPoint extends KnowledgeChunk {
  pointId: string;
  vector: number[];
  embeddingModel: string;
  storeKey: string;
}

export interface VectorSearchResult {
  pointId: string;
  documentId: string;
  canonicalKey: string;
  versionId: string;
  score: number;
  text: string;
  citation: Citation;
}

export interface ActiveVersionFilter {
  versionIds: string[];
}

export interface VectorStore {
  readonly kind: "qdrant" | "local-demo";
  readonly identity: string;
  ensureReady(): Promise<void>;
  upsert(points: VectorPoint[]): Promise<void>;
  search(vector: number[], active: ActiveVersionFilter, limit: number, threshold: number): Promise<VectorSearchResult[]>;
  countVersion(versionId: string): Promise<number>;
  deleteVersion(versionId: string): Promise<void>;
}

export interface Embedder {
  readonly kind: "gemini" | "local-demo";
  readonly identity: string;
  readonly model: string;
  readonly dimensions: 768;
  embedDocuments(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

export interface KnowledgeIngestionProcessor {
  processJob(jobId: string, maxBatches?: number): Promise<"processed" | "completed" | "not-found">;
}
