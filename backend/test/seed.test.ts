import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadCatalogue } from "../src/catalogue/load.js";
import { createMemoryDatabase, type Database } from "../src/db/database.js";
import { runMigrations } from "../src/db/migrate.js";
import { seedCatalogue } from "../seed/seed.js";

let database: Database;

beforeEach(async () => {
  database = createMemoryDatabase();
  await runMigrations(database);
});

afterEach(async () => {
  await database.close();
});

describe("catalogue seed", () => {
  it("loads gangs, tiers and FAQ and is idempotent", async () => {
    const catalogue = await loadCatalogue();
    const first = await seedCatalogue(database, catalogue);
    const second = await seedCatalogue(database, catalogue);
    expect(first.versionCreated).toBe(true);
    expect(second.versionCreated).toBe(false);
    expect(first.entries).toBe(32);

    const entries = await database.query<{ category: string; count: number }>(
      "SELECT category, COUNT(*)::int AS count FROM catalogue_entries GROUP BY category",
    );
    const counts = Object.fromEntries(entries.rows.map((row) => [row.category, row.count]));
    expect(counts).toMatchObject({ gang: 13, tier: 4, faq: 8, currency: 2, guide: 4 });
    const versions = await database.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM knowledge_versions",
    );
    const documents = await database.query<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM knowledge_documents",
    );
    expect(versions.rows[0]?.count).toBe(1);
    expect(documents.rows[0]?.count).toBe(1);
  });
});
