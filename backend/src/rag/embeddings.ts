import { createHash } from "node:crypto";
import { GoogleGenAI } from "@google/genai";
import type { AppConfig } from "../config.js";
import type { Embedder } from "../knowledge/types.js";

function normalize(vector: number[]): number[] {
  const magnitude = Math.sqrt(vector.reduce((sum, value) => sum + value * value, 0));
  return magnitude === 0 ? vector : vector.map((value) => value / magnitude);
}

export class LocalDemoEmbedder implements Embedder {
  readonly kind = "local-demo" as const;
  readonly identity = "demo-hash-768:v1";
  readonly model = "deterministic-local-hash-demo";
  readonly dimensions = 768 as const;

  private embed(text: string): number[] {
    const vector = Array<number>(this.dimensions).fill(0);
    const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
    const features = [...tokens, ...tokens.slice(1).map((token, index) => `${tokens[index]}_${token}`)];
    for (const feature of features) {
      const digest = createHash("sha256").update(feature).digest();
      const index = digest.readUInt16BE(0) % this.dimensions;
      const sign = digest[2]! % 2 === 0 ? 1 : -1;
      vector[index] = (vector[index] ?? 0) + sign;
    }
    return normalize(vector);
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    return texts.map((text) => this.embed(text));
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.embed(text);
  }
}

export class GeminiEmbedder implements Embedder {
  readonly kind = "gemini" as const;
  readonly identity: string;
  readonly dimensions = 768 as const;
  private readonly client: GoogleGenAI;

  constructor(private readonly config: AppConfig) {
    if (!config.geminiApiKey) throw new Error("GEMINI_API_KEY is required for Gemini embeddings");
    if (config.embeddingDimension !== this.dimensions) {
      throw new Error("This project requires EMBEDDING_DIMENSION=768 and a new collection for any dimension change");
    }
    this.client = new GoogleGenAI({ apiKey: config.geminiApiKey });
    this.identity = `gemini:${config.geminiEmbeddingModel}:${this.dimensions}`;
  }

  get model(): string {
    return this.config.geminiEmbeddingModel;
  }

  private async embed(texts: string[], taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"): Promise<number[][]> {
    const response = await this.client.models.embedContent({
      model: this.model,
      contents: texts.map((text) => ({ parts: [{ text }] })),
      config: { taskType, outputDimensionality: this.dimensions },
    });
    const vectors = response.embeddings?.map((embedding) => embedding.values);
    if (!vectors || vectors.length !== texts.length || vectors.some((vector) => !vector || vector.length !== this.dimensions)) {
      throw new Error("Gemini returned missing or incorrectly sized embeddings");
    }
    return vectors as number[][];
  }

  embedDocuments(texts: string[]): Promise<number[][]> {
    return this.embed(texts, "RETRIEVAL_DOCUMENT");
  }

  async embedQuery(text: string): Promise<number[]> {
    const [vector] = await this.embed([text], "RETRIEVAL_QUERY");
    if (!vector) throw new Error("Gemini returned no query embedding");
    return vector;
  }
}

export function createEmbedder(config: AppConfig): Embedder {
  return config.geminiApiKey ? new GeminiEmbedder(config) : new LocalDemoEmbedder();
}
