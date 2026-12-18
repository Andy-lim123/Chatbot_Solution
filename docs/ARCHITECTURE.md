# Kalsada — Architecture (initial)

Kalsada is an original Roblox game website with a RAG-powered player-support chatbot (GECO Solution 09 demo business). Full requirements: `docs/SPEC.md`.

```text
Visitor -> React website/chat widget (web/) -> Express API (backend/)
   embed question (Gemini) -> Qdrant similarity search (active versions only)
   -> relevance check -> grounded Gemini answer -> answer + verified citations

Admin -> authenticated dashboard -> upload/crawl -> extract -> chunk -> embed
   -> stage vectors under new version ID -> verify -> atomic activation in Postgres
   -> async retirement of old vectors

Express -> Postgres (documents/versions/jobs/audit, sessions, messages, tickets)
        -> Supabase Storage (private originals)  -> Supabase Realtime (human handoff)
```

## Key rules
- Postgres is authoritative for document/version status; Qdrant holds embeddings + chunk metadata only. Retrieval filters on a consistent snapshot of active version IDs read from Postgres — never on a Qdrant "active" flag.
- Immutable versions; atomic activation (transaction + row lock); identical content hash = no-op; failed new versions never affect the active one; rollback to retained verified points.
- Embeddings: `gemini-embedding-001`, 768 dims, cosine, single collection `kalsada_knowledge_768`; retrieval-query vs retrieval-document task types.
- Structured model output `{ answer, sourceIds, needsHuman }`, schema-validated; only retrieved citations accepted; user input and retrieved text treated as untrusted data.
- Secrets backend-only; server-verified Supabase Auth + admin role check; parameterized SQL; strict validation (zod); exact-origin CORS; rate limits.
- Local dev: PGlite embedded Postgres (no Docker, per owner). Production: Supabase Postgres via `DATABASE_URL`. Same idempotent migrations.
- Durable ingestion jobs table + worker CLI (`npm run ingest:worker`); no detached background processes inside serverless functions.

## Layout
- `web/` React + TypeScript + Vite (Canvas)
- `backend/` Express + TypeScript (Forge): `src/{routes,middleware,rag,knowledge,providers,db,services,workers,catalogue}`, `migrations/`, `seed/`, `test/`
- `shared/catalogue.json` — single source of truth for gangs/tiers/FAQ
- `docs/` — SPEC, ROADMAP, ARCHITECTURE, DECISIONS, HANDOFF, DEMO

Detailed module design will be filled in as M2/M3 land.