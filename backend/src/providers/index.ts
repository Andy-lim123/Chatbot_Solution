import type { AppConfig } from "../config.js";
import { GeminiProvider } from "./gemini.js";
import { QdrantProvider } from "./qdrant.js";
import { SupabaseProvider } from "./supabase.js";
import type { ProviderClient, ProviderStatus } from "./types.js";

export type ProviderName = "gemini" | "qdrant" | "supabase";

export class Providers {
  readonly gemini: GeminiProvider;
  readonly qdrant: QdrantProvider;
  readonly supabase: SupabaseProvider;
  private readonly clients: ProviderClient[];

  constructor(config: AppConfig) {
    this.gemini = new GeminiProvider(config);
    this.qdrant = new QdrantProvider(config);
    this.supabase = new SupabaseProvider(config);
    this.clients = [this.gemini, this.qdrant, this.supabase];
  }

  configuration(): Record<ProviderName, ProviderStatus> {
    return Object.fromEntries(
      this.clients.map((client) => [client.name, client.configuration()]),
    ) as Record<ProviderName, ProviderStatus>;
  }

  async checkAvailability(): Promise<Record<ProviderName, ProviderStatus>> {
    const statuses = await Promise.all(this.clients.map((client) => client.checkAvailability()));
    return Object.fromEntries(
      this.clients.map((client, index) => [client.name, statuses[index]]),
    ) as Record<ProviderName, ProviderStatus>;
  }
}

export type { ProviderClient, ProviderStatus } from "./types.js";
