import "dotenv/config";
import { createHash, randomUUID } from "node:crypto";
import { loadCatalogue, type Catalogue } from "../src/catalogue/load.js";
import { loadConfig, safeErrorMessage, secretValues } from "../src/config.js";
import { createDatabase, type Database, type DatabaseTransaction } from "../src/db/database.js";
import { runMigrations } from "../src/db/migrate.js";

const documentId = "6f43c7a4-25c5-4a99-b8e7-000000000001";
const documentUuid = "6f43c7a4-25c5-4a99-b8e7-000000000002";

type Entry = { key: string; category: string; title: string; content: unknown };

function catalogueEntries(catalogue: Catalogue): Entry[] {
  return [
    { key: "game:overview", category: "game", title: "Kalsada overview", content: catalogue.game },
    ...catalogue.game.guideSteps.map((step, index) => ({
      key: `guide:${index + 1}`,
      category: "guide",
      title: `Guide step ${index + 1}`,
      content: { step },
    })),
    ...catalogue.game.currencies.map((currency) => ({
      key: `currency:${currency.key}`,
      category: "currency",
      title: currency.name,
      content: currency,
    })),
    ...catalogue.hideoutTiers.map((tier) => ({
      key: `tier:${tier.tier}`,
      category: "tier",
      title: tier.name,
      content: tier,
    })),
    ...catalogue.gangs.map((gang) => ({
      key: `gang:${gang.id}`,
      category: "gang",
      title: gang.name,
      content: gang,
    })),
    ...catalogue.faq.map((faq, index) => ({
      key: `faq:${index + 1}`,
      category: "faq",
      title: faq.q,
      content: faq,
    })),
  ];
}

async function upsertEntries(transaction: DatabaseTransaction, entries: Entry[]): Promise<void> {
  for (const entry of entries) {
    await transaction.query(
      `INSERT INTO catalogue_entries (entry_key, category, title, content)
       VALUES ($1, $2, $3, $4::jsonb)
       ON CONFLICT (entry_key) DO UPDATE SET
         category = EXCLUDED.category,
         title = EXCLUDED.title,
         content = EXCLUDED.content,
         updated_at = now()
       WHERE catalogue_entries.category IS DISTINCT FROM EXCLUDED.category
          OR catalogue_entries.title IS DISTINCT FROM EXCLUDED.title
          OR catalogue_entries.content IS DISTINCT FROM EXCLUDED.content`,
      [entry.key, entry.category, entry.title, JSON.stringify(entry.content)],
    );
  }
}

export async function seedCatalogue(database: Database, catalogue: Catalogue) {
  const contentHash = createHash("sha256").update(JSON.stringify(catalogue)).digest("hex");
  const entries = catalogueEntries(catalogue);

  return database.transaction(async (transaction) => {
    const documents = await transaction.query<{ id: string }>(
      `INSERT INTO knowledge_documents
        (id, document_uuid, canonical_key, title, source_type, source_uri, visibility)
       VALUES ($1, $2, 'kalsada.catalogue', 'Kalsada catalogue and player guide', 'website', $3, 'public')
       ON CONFLICT (canonical_key) DO UPDATE SET
         title = EXCLUDED.title,
         source_uri = EXCLUDED.source_uri,
         updated_at = now()
       RETURNING id`,
      [documentId, documentUuid, "seed/output/knowledge.html"],
    );
    const actualDocumentId = documents.rows[0]?.id;
    if (!actualDocumentId) {
      throw new Error("Catalogue document upsert returned no ID");
    }
    await transaction.query("SELECT id FROM knowledge_documents WHERE id = $1 FOR UPDATE", [actualDocumentId]);
    await upsertEntries(transaction, entries);

    const existing = await transaction.query<{ id: string; version_number: number }>(
      "SELECT id, version_number FROM knowledge_versions WHERE document_id = $1 AND content_sha256 = $2",
      [actualDocumentId, contentHash],
    );
    if (existing.rows[0]) {
      return { entries: entries.length, documentId: actualDocumentId, versionCreated: false, version: existing.rows[0].version_number };
    }

    const versionNumber = await transaction.query<{ next: number }>(
      "SELECT COALESCE(MAX(version_number), 0) + 1 AS next FROM knowledge_versions WHERE document_id = $1",
      [actualDocumentId],
    );
    const next = versionNumber.rows[0]?.next ?? 1;
    const versionId = randomUUID();
    await transaction.query(
      `INSERT INTO knowledge_versions
        (id, document_id, version_number, content_sha256, extraction_status, embedding_status)
       VALUES ($1, $2, $3, $4, 'extracted', 'pending')`,
      [versionId, actualDocumentId, next, contentHash],
    );
    await transaction.query(
      `INSERT INTO knowledge_audit (id, actor_id, action, document_id, version_id, details)
       VALUES ($1, 'seed', 'catalogue_seeded', $2, $3, $4::jsonb)`,
      [randomUUID(), actualDocumentId, versionId, JSON.stringify({ entries: entries.length })],
    );
    return { entries: entries.length, documentId: actualDocumentId, versionCreated: true, version: next };
  });
}

async function main() {
  const config = loadConfig();
  const database = createDatabase(config);
  try {
    await runMigrations(database);
    const result = await seedCatalogue(database, await loadCatalogue());
    console.log(JSON.stringify({ ...result, database: database.kind, activeForRag: false }));
  } catch (error) {
    console.error(`Seed failed: ${safeErrorMessage(error, secretValues(config))}`);
    process.exitCode = 1;
  } finally {
    await database.close();
  }
}

if (process.argv[1]?.endsWith("seed.ts")) {
  await main();
}
