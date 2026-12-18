import { QdrantClient } from "@qdrant/js-client-rest";
import { safeErrorMessage, type AppConfig } from "../config.js";
import { notConfigured, type ProviderClient, type ProviderStatus } from "./types.js";

export class QdrantProvider implements ProviderClient {
  readonly name = "qdrant" as const;
  private readonly client: QdrantClient | null;

  constructor(private readonly config: AppConfig) {
    this.client = config.qdrantUrl
      ? new QdrantClient({
          url: config.qdrantUrl,
          ...(config.qdrantApiKey ? { apiKey: config.qdrantApiKey } : {}),
          timeout: 10_000,
        })
      : null;
  }

  configuration(): ProviderStatus {
    return this.client
      ? {
          configured: true,
          reachable: null,
          detail: `Qdrant URL present; collection ${this.config.qdrantCollection} has not been checked`,
        }
      : notConfigured("QDRANT_URL is missing; vector retrieval is blocked");
  }

  async checkAvailability(): Promise<ProviderStatus> {
    if (!this.client) {
      return this.configuration();
    }
    try {
      const collection = await this.client.getCollection(this.config.qdrantCollection);
      const configuredSize = collection.config?.params.vectors;
      const size = typeof configuredSize === "object" && configuredSize && "size" in configuredSize
        ? configuredSize.size
        : undefined;
      if (size !== undefined && Number(size) !== this.config.embeddingDimension) {
        return {
          configured: true,
          reachable: false,
          detail: `Collection is reachable but its vector size ${String(size)} does not match EMBEDDING_DIMENSION=${this.config.embeddingDimension}`,
        };
      }
      return {
        configured: true,
        reachable: true,
        detail: `Collection ${this.config.qdrantCollection} is reachable`,
      };
    } catch (error) {
      return {
        configured: true,
        reachable: false,
        detail: `Qdrant availability check failed: ${safeErrorMessage(error, [this.config.qdrantApiKey ?? ""])}`,
      };
    }
  }
}
