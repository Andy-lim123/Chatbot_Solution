import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { AppConfig } from "../config.js";

export interface OriginalStorage {
  remove(key: string): Promise<void>;
  readonly kind: "local" | "supabase";
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
}

export class LocalStorage implements OriginalStorage {
  async remove(key: string) {
    await rm(this.path(key), { force: true });
  }
  readonly kind = "local" as const;
  constructor(private readonly root: string) {}

  private path(key: string): string {
    if (!/^[a-zA-Z0-9/_.-]+$/.test(key) || key.includes(".."))
      throw new Error("Invalid storage key");
    const path = resolve(this.root, key);
    if (!path.startsWith(resolve(this.root)))
      throw new Error("Invalid storage path");
    return path;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, data, { flag: "wx" }).catch(
      async (error: unknown) => {
        if ((error as { code?: string }).code !== "EEXIST") throw error;
      },
    );
  }

  async get(key: string): Promise<Buffer> {
    return readFile(this.path(key));
  }
}

export class SupabaseStorage implements OriginalStorage {
  async remove(key: string) {
    const { error } = await this.client.storage.from(this.bucket).remove([key]);
    if (error) throw error;
  }
  readonly kind = "supabase" as const;
  constructor(
    private readonly client: SupabaseClient,
    private readonly bucket: string,
  ) {}

  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    const { error } = await this.client.storage
      .from(this.bucket)
      .upload(key, data, { contentType, upsert: false });
    if (error)
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  async get(key: string): Promise<Buffer> {
    const { data, error } = await this.client.storage
      .from(this.bucket)
      .download(key);
    if (error)
      throw new Error(`Supabase Storage download failed: ${error.message}`);
    return Buffer.from(await data.arrayBuffer());
  }
}

export function createStorage(config: AppConfig): OriginalStorage {
  if (config.supabaseUrl && config.supabaseServiceRoleKey) {
    const client = createClient(
      config.supabaseUrl,
      config.supabaseServiceRoleKey,
      {
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    return new SupabaseStorage(client, config.supabaseStorageBucket);
  }
  return new LocalStorage(join(config.localStorageDir));
}
