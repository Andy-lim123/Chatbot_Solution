import { GoogleGenAI } from "@google/genai";
import { safeErrorMessage, type AppConfig } from "../config.js";
import { notConfigured, type ProviderClient, type ProviderStatus } from "./types.js";

export class GeminiProvider implements ProviderClient {
  readonly name = "gemini" as const;
  private readonly client: GoogleGenAI | null;

  constructor(private readonly config: AppConfig) {
    this.client = config.geminiApiKey
      ? new GoogleGenAI({ apiKey: config.geminiApiKey })
      : null;
  }

  configuration(): ProviderStatus {
    return this.client
      ? {
          configured: true,
          reachable: null,
          detail: `API key present; generation model ${this.config.geminiModel} and embedding model ${this.config.geminiEmbeddingModel} have not been checked`,
        }
      : notConfigured("GEMINI_API_KEY is missing; live Gemini calls are blocked");
  }

  async checkAvailability(): Promise<ProviderStatus> {
    if (!this.client) {
      return this.configuration();
    }
    try {
      await this.client.models.get({ model: this.config.geminiModel });
      return {
        configured: true,
        reachable: true,
        detail: `Generation model ${this.config.geminiModel} is accessible; embedding access has not been exercised`,
      };
    } catch (error) {
      return {
        configured: true,
        reachable: false,
        detail: `Gemini availability check failed: ${safeErrorMessage(error, [this.config.geminiApiKey ?? ""])}`,
      };
    }
  }
}
