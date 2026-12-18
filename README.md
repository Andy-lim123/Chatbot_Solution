# Kalsada

Original Roblox game website with a RAG-powered player-support chatbot — GECO Build Week, Solution 09 (generative AI customer engagement).

**Status: in development.** See `docs/SPEC.md` (authoritative spec), `docs/ROADMAP.md` (milestones/status), `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`.

## Layout
- `web/` — React + TypeScript + Vite website + chat widget + admin dashboard
- `backend/` — Node.js + Express (TypeScript) API, RAG pipeline, knowledge versioning, workers
- `shared/catalogue.json` — single source of truth: 13 gangs, 39 wardrobe looks, 4 hideout tiers, FAQ
- `docs/` — spec and project docs · `scripts/` — utilities

## Quick start (local)
See [setup and release checks](docs/DEPLOYMENT.md). Use AI_MODE=demo-rag for locally indexed answers and /admin for source management, conversations and tickets. Use AI_MODE=demo for the built-in catalogue. The live provider path requires staging verification.

Resume from [.qoder/handoff.md](.qoder/handoff.md).
