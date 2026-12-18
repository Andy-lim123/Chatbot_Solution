import { createHash, randomUUID } from "node:crypto";
import type { Database } from "../db/database.js";
import type { AppConfig } from "../config.js";
import { createEmbedder } from "../rag/embeddings.js";
import { createVectorStore, toVectorPoint } from "../rag/vector-store.js";
import { chunkSections } from "./chunk.js";
import type {
  ExtractedSection,
  KnowledgeSourceType,
  KnowledgeVisibility,
} from "./types.js";

export const hash = (text: string) =>
  createHash("sha256").update(text).digest("hex");
export async function advance(db: Database, c: AppConfig, id: string) {
  const lease = randomUUID();
  const [j] = (
    await db.query<{ version_id: string; processed_chunks: number }>(
      `update ingestion_jobs set status='running',lease_owner=$2,lease_expires_at=now()+interval '2 minutes'
 where id=$1 and (status='queued' or (status='running' and lease_expires_at<now())) returning *`,
      [id, lease],
    )
  ).rows;
  if (!j) return;
  try {
    const [v] = (
      await db.query<{
        document_id: string;
        title: string;
        canonical_key: string;
        source_type: KnowledgeSourceType;
        visibility: KnowledgeVisibility;
        extracted_sections: ExtractedSection[];
      }>(
        "select v.*,d.title,d.canonical_key,d.source_type,d.visibility from knowledge_versions v join knowledge_documents d on d.id=v.document_id where v.id=$1",
        [j.version_id],
      )
    ).rows;
    if (!v) throw Error();
    const chunks = chunkSections(v.extracted_sections);
    const start = j.processed_chunks,
      batch = chunks.slice(start, start + c.ingestionBatchSize);
    if (!batch.length) throw Error();
    if (c.aiMode === "rag" && (!c.geminiApiKey || !c.qdrantUrl)) throw Error();
    const settings =
      c.aiMode === "demo-rag" ? { ...c, geminiApiKey: "", qdrantUrl: "" } : c;
    const e = createEmbedder(settings),
      store = createVectorStore(settings, db, e);
    await store.ensureReady();
    const vectors = await e.embedDocuments(batch.map((x) => x.text));
    await store.upsert(
      batch.map((x, i) =>
        toVectorPoint(
          {
            ...x,
            documentId: v.document_id,
            versionId: j.version_id,
            canonicalKey: v.canonical_key,
            sourceTitle: v.title,
            sourceType: v.source_type,
            visibility: v.visibility,
            chunkIndex: start + i,
            contentHash: hash(start + i + ":" + x.text),
          },
          vectors[i]!,
          e,
        ),
      ),
    );
    const count = start + batch.length,
      done = count === chunks.length;
    if (done && (await store.countVersion(j.version_id)) !== count)
      throw Error();
    await db.transaction(async (t) => {
      if (
        (
          await t.query(
            "update ingestion_jobs set status=$3,processed_chunks=$4,total_chunks=$5,lease_owner=null,updated_at=now() where id=$1 and lease_owner=$2",
            [id, lease, done ? "succeeded" : "queued", count, chunks.length],
          )
        ).rowCount
      )
        await t.query(
          "update knowledge_versions set embedding_status=$2,indexed_chunk_count=$3,expected_chunk_count=$4,last_indexed_at=now() where id=$1",
          [j.version_id, done ? "indexed" : "indexing", count, chunks.length],
        );
    });
  } catch {
    await db.transaction(async (t) => {
      if (
        (
          await t.query(
            "update ingestion_jobs set status='failed',attempts=attempts+1,error='Indexing failed. Check provider and storage settings.',lease_owner=null where id=$1 and lease_owner=$2",
            [id, lease],
          )
        ).rowCount
      )
        await t.query(
          "update knowledge_versions set embedding_status='failed' where id=$1",
          [j.version_id],
        );
    });
  }
}
