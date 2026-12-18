CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY,
  token_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  mode TEXT NOT NULL CHECK (mode IN ('demo', 'rag', 'system')),
  status TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS messages_session_created_idx ON messages(session_id, created_at);

CREATE TABLE IF NOT EXISTS tickets (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  issue TEXT NOT NULL,
  username TEXT,
  transcript_consent BOOLEAN NOT NULL DEFAULT false,
  delivery_state TEXT NOT NULL CHECK (delivery_state IN ('pending', 'delivered', 'failed')),
  external_conversation_id TEXT,
  delivery_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_session_created_idx ON tickets(session_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS tickets_external_conversation_idx
  ON tickets(external_conversation_id) WHERE external_conversation_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS ticket_replies (
  id UUID PRIMARY KEY,
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  external_message_id TEXT,
  author_type TEXT NOT NULL CHECK (author_type IN ('agent', 'user', 'system')),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(ticket_id, external_message_id)
);
CREATE INDEX IF NOT EXISTS ticket_replies_ticket_created_idx
  ON ticket_replies(ticket_id, created_at);

CREATE TABLE IF NOT EXISTS knowledge_documents (
  id UUID PRIMARY KEY,
  document_uuid UUID NOT NULL UNIQUE,
  canonical_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('website', 'pdf', 'text', 'markdown', 'docx')),
  source_uri TEXT,
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'private')),
  active_version_id UUID,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_documents_active_version_idx
  ON knowledge_documents(active_version_id);

CREATE TABLE IF NOT EXISTS knowledge_versions (
  id UUID PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES knowledge_documents(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  storage_key TEXT,
  content_sha256 TEXT NOT NULL,
  extraction_status TEXT NOT NULL CHECK (extraction_status IN ('draft', 'extracting', 'extracted', 'failed')),
  embedding_status TEXT NOT NULL CHECK (embedding_status IN ('pending', 'indexing', 'indexed', 'failed')),
  expected_chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (expected_chunk_count >= 0),
  indexed_chunk_count INTEGER NOT NULL DEFAULT 0 CHECK (indexed_chunk_count >= 0),
  error TEXT,
  author_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(document_id, version_number),
  UNIQUE(document_id, content_sha256)
);
CREATE INDEX IF NOT EXISTS knowledge_versions_document_idx
  ON knowledge_versions(document_id, version_number DESC);

CREATE TABLE IF NOT EXISTS ingestion_jobs (
  id UUID PRIMARY KEY,
  version_id UUID NOT NULL REFERENCES knowledge_versions(id) ON DELETE CASCADE,
  step TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'failed')),
  processed_chunks INTEGER NOT NULL DEFAULT 0 CHECK (processed_chunks >= 0),
  total_chunks INTEGER NOT NULL DEFAULT 0 CHECK (total_chunks >= 0),
  lease_owner TEXT,
  lease_expires_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ingestion_jobs_claim_idx
  ON ingestion_jobs(status, lease_expires_at, created_at);

CREATE TABLE IF NOT EXISTS admin_users (
  user_id UUID PRIMARY KEY,
  role TEXT NOT NULL CHECK (role = 'admin'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge_audit (
  id UUID PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  document_id UUID REFERENCES knowledge_documents(id) ON DELETE SET NULL,
  version_id UUID REFERENCES knowledge_versions(id) ON DELETE SET NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS knowledge_audit_document_created_idx
  ON knowledge_audit(document_id, created_at);

CREATE TABLE IF NOT EXISTS catalogue_entries (
  entry_key TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('game', 'guide', 'currency', 'tier', 'gang', 'faq')),
  title TEXT NOT NULL,
  content JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS catalogue_entries_category_idx ON catalogue_entries(category);
