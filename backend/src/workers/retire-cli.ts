import "dotenv/config";
import { loadConfig } from "../config.js";
import { createDatabase } from "../db/database.js";
import { createEmbedder } from "../rag/embeddings.js";
import { createVectorStore } from "../rag/vector-store.js";

// Keep the latest inactive version available for instant rollback.
const c = loadConfig(),
  db = createDatabase(c);
const settings =
  c.aiMode === "demo-rag" ? { ...c, geminiApiKey: "", qdrantUrl: "" } : c;
const store = createVectorStore(settings, db, createEmbedder(settings));
try {
  const docs = await db.query<{ id: string }>(
    "select id from knowledge_documents",
  );
  for (const doc of docs.rows)
    await db.transaction(async (t) => {
      const locked = await t.query(
        "select id from knowledge_documents where id=$1 and updated_at < now()-($2::double precision * interval '1 millisecond') for update",
        [doc.id, c.retirementGraceMs],
      );
      if (!locked.rowCount) return;
      const stale = await t.query<{ id: string }>(
        `select v.id from knowledge_versions v join knowledge_documents d on d.id=v.document_id
 where d.id=$1 and v.id is distinct from d.active_version_id and v.activated_at is not null and v.embedding_status='indexed' and v.last_indexed_at<=v.activated_at
 order by v.activated_at desc offset 1`,
        [doc.id],
      );
      for (const { id } of stale.rows) {
        if (store.kind === "local-demo")
          await t.query(
            "delete from knowledge_vectors where version_id=$1 and store_key=$2",
            [id, store.identity],
          );
        else await store.deleteVersion(id);
        await t.query(
          "update knowledge_versions set embedding_status='pending',indexed_chunk_count=0 where id=$1",
          [id],
        );
        await t.query(
          "update ingestion_jobs set status='failed',processed_chunks=0,attempts=0,error='Retired. Retry to rebuild before rollback.' where version_id=$1",
          [id],
        );
      }
    });
} finally {
  await db.close();
}
