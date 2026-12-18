export interface ProviderStatus {
  configured: boolean;
  reachable: boolean | null;
  detail: string;
}

export interface ProviderClient {
  readonly name: "gemini" | "qdrant" | "supabase";
  configuration(): ProviderStatus;
  checkAvailability(): Promise<ProviderStatus>;
}

export function notConfigured(detail: string): ProviderStatus {
  return { configured: false, reachable: null, detail };
}
