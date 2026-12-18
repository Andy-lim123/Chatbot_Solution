import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { safeErrorMessage, type AppConfig } from "../config.js";
import { notConfigured, type ProviderClient, type ProviderStatus } from "./types.js";

export class SupabaseProvider implements ProviderClient {
  readonly name = "supabase" as const;
  private readonly client: SupabaseClient | null;

  constructor(private readonly config: AppConfig) {
    this.client = config.supabaseUrl && config.supabaseServiceRoleKey
      ? createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        })
      : null;
  }

  configuration(): ProviderStatus {
    return this.client
      ? {
          configured: true,
          reachable: null,
          detail: `Service-role configuration present; private bucket ${this.config.supabaseStorageBucket} has not been checked`,
        }
      : notConfigured("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required; storage/auth administration is blocked");
  }

  async checkAvailability(): Promise<ProviderStatus> {
    if (!this.client) {
      return this.configuration();
    }
    try {
      const { error } = await this.client.storage
        .from(this.config.supabaseStorageBucket)
        .list("", { limit: 1 });
      if (error) {
        throw new Error(error.message);
      }
      return {
        configured: true,
        reachable: true,
        detail: `Private storage bucket ${this.config.supabaseStorageBucket} is accessible with the service role`,
      };
    } catch (error) {
      return {
        configured: true,
        reachable: false,
        detail: `Supabase availability check failed: ${safeErrorMessage(error, [this.config.supabaseServiceRoleKey ?? ""])}`,
      };
    }
  }
}
