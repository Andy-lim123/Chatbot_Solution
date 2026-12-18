ALTER TABLE knowledge_documents
  ADD COLUMN IF NOT EXISTS approved_public BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE knowledge_versions
  ADD COLUMN IF NOT EXISTS extracted_sections JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_indexed_at TIMESTAMPTZ;

ALTER TABLE ingestion_jobs
  ADD COLUMN IF NOT EXISTS next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS checkpoint JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

ALTER TABLE messages DROP CONSTRAINT IF EXISTS messages_mode_check;
ALTER TABLE messages
  ADD CONSTRAINT messages_mode_check CHECK (mode IN ('demo', 'demo-rag', 'rag', 'system'));

CREATE TABLE IF NOT EXISTS knowledge_vectors (
  point_id UUID PRIMARY KEY,
  store_key TEXT NOT NULL,
  document_id UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  version_id UUID NOT NULL REFERENCES knowledge_versions(id) ON DELETE CASCADE,
  canonical_key TEXT NOT NULL,
  source_title TEXT NOT NULL,
  source_type TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'private')),
  citation_url TEXT,
  section TEXT,
  page INTEGER,
  text TEXT NOT NULL,
  chunk_index INTEGER NOT NULL,
  content_hash TEXT NOT NULL,
  embedding_model TEXT NOT NULL,
  vector JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(store_key, version_id, chunk_index)
);
CREATE INDEX IF NOT EXISTS knowledge_vectors_snapshot_idx
  ON knowledge_vectors(store_key, visibility, version_id);
CREATE INDEX IF NOT EXISTS knowledge_vectors_document_idx
  ON knowledge_vectors(document_id, version_id);

CREATE TABLE IF NOT EXISTS knowledge_conflicts (
  id UUID PRIMARY KEY,
  canonical_key TEXT NOT NULL,
  document_id UUID REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  other_document_id UUID REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  version_id UUID REFERENCES knowledge_versions(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('open', 'resolved')),
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_conflicts_status_idx
  ON knowledge_conflicts(status, canonical_key);
