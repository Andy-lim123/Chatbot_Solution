# Kalsada — Roadmap

Project: GECO Build Week · Solution 09 — Generative AI customer-engagement chatbot, demonstrated through the original Roblox game website **Kalsada** (formerly Kurogane District).
Authoritative spec: `docs/SPEC.md`. Single catalogue source of truth: `shared/catalogue.json` (13 gangs, 39 wardrobe looks, 4 hideout tiers).

## Milestones

| # | Milestone | Status | Owner |
|---|---|---|---|
| M1 | Website and catalogue | Established QA evidence retained | Web |
| M2 | API and persistence | Local tests pass | API |
| M3 | Versioned knowledge and retrieval | Live Gemini + Qdrant verified with two policy versions | API + web |
| M4 | Admin and handoff | Local visitor and agent flow passed. Supabase Auth, Postgres and Realtime passed | API + web |
| M5 | Release validation | See .qoder/handoff.md and docs/DEPLOYMENT.md. Vercel production live, mobile RAG verified | QA |

## Constraints
- No Docker (owner instruction). Local dev uses PGlite (embedded Postgres) instead of local containers; production uses Supabase Postgres via `DATABASE_URL`.
- No public deployment without owner approval. No paid services. Secrets backend-only.
- Live providers verified. Permanent admin role verified.



