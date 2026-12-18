# Kalsada · 2026-12-18 · Supabase support

Supersedes older Chatwoot instructions. No deployment or commits. Keep MVP scope. No external inbox. Migration 005, Express session checks, Supabase Auth and empty Realtime notifications with polling fallback. Local mode unchanged. See docs/DEPLOYMENT.md.

Verified 18 affected tests and a two-tab Chrome test with mobile visitor on PGlite. Automatic handoff, assignment, two-way messages and resolution passed. Ticket suite passed again after final edits. Simulated realtime schema accepted triggers. Gemini and Qdrant Cloud live upload/index/retrieval passed with 11 then 23 day policy and correct active citations. Test document and vectors removed. Configured collection created.

Supabase live 2026-12-18. Migrations 001–005 applied via port 6543. Real temporary login denied before role (403), allowed after (200). Ticket opened, assigned, replied to in both directions and resolved. Five Realtime events received. Test agent and session removed. Existing Kalsada handbook uploaded to private Storage, 17/17 chunks indexed and activated. Tier 2 answer 5 cited correct version. Local backend/.env now AI_MODE=rag. Web build passed with bundle-size warning. Permanent agent confirmed and admin role verified in Supabase. Personal password login not tested. Deployment needs authorization. Do not put ADMIN_DEV_TOKEN in Vercel.

## Historical notes

# Kalsada checkpoint · 2026-12-17 · Codex

Recovered an unborn main branch with the whole project untracked. Preserved the working tree. No commits, push or deployment. AGENTS.md added. Earlier Qoder notes below are historical.

## MVP continuation

Keep the existing scope. Added missing provider fields to ignored backend/.env without changing demo mode. No live credentials available. Fixed Chatwoot API inbox association and source ID. Targeted mock delivery retry and backend build passed. Mobile Chrome at 375×812 passed login through activation with zero page, form or drawer horizontal overflow. One resource DNS error persisted. Next run live checks only after credentials are configured. Use synthetic policy and ticket data. No deployment authorized.

## Implementation

- M3 connected admin UI, API, storage, extraction, leased indexing, CLI workers, explicit activation, rollback, archive/delete and active-public retrieval with local or Gemini/Qdrant providers. Fixed PDF.js API mismatch, SQL placeholders and repeated HTML chunk IDs.
- M4 added Supabase token verification and role checks, dashboard, conversation history, ticket replies, migration 004 and Chatwoot retry checkpoints. Use the visitor reply check to pull public replies.
- M5 added Vercel configuration, API entry point and docs/DEPLOYMENT.md. No changes to backend/.env. Default demo uses catalogue only. Choose demo-rag to test local retrieval.

## Evidence

Backend npm run build (TypeScript noEmit) and web npm run build passed. Final npm test in backend passed 31/31 across seven files. Includes handbook PDF, fixture HTML via simulated fetch, duplicate and failed uploads, activation, rollback, deletion, session access and simulated Chatwoot retry and note filtering. web/tests-e2e/admin.mjs passed on isolated PGlite and Chrome through activation. A resource DNS error did not block the flow. Do not repeat unchanged M1/M2 audits.

## Next release gate

No Gemini, Qdrant, Supabase, Postgres or Chatwoot credentials configured in backend/.env. Follow docs/DEPLOYMENT.md in authorized staging. Verify cloud auth and storage permissions, real embedding/generation, agent delivery, egress restrictions, distributed rate limiting, concurrent operations, retirement/rebuild, DOCX and hosted routing. No live release claim. Check ambiguous Chatwoot timeouts manually if an external write succeeded before its ID was persisted. Retired versions must be reindexed before rollback. Do not deploy without approval.

---

## Historical Qoder checkpoint

# Handoff: Kalsada — QA/review done, fixes + M3 in flight
Date: 2026-12-17 | Focus: LEAN — verify Forge's fixes+M3 RAG and Canvas's fixes+Knowledge Base UI, live re-test, finish. Owner: no overengineering, ship core fast, brevity budgets literal.

## Goal
Build Kalsada (GECO Solution 09): original Roblox game website + real RAG support chatbot. Spec: `docs/SPEC.md` (§4 versioning, §5 RAG, §8 acceptance). Owner: Andy/Joab; Atlas is PM.

## Status
- Done & verified: M1 website + M2 backend foundation. Atlas re-ran full backend suite: 29/29 (Forge 15 + Hunter 14 e2e). Hunter live E2E 12/12 (real browser+backend, ticket in DB), spot-checks 37/38, offline honesty 5/5, PDF 17pp verified. Evidence: `web/tests-e2e/` (results JSON + 15 screenshots), `web/screenshots/` (15).
- Sentinel review: no Critical/High; M2 approved for M3 conditional on FK fix (Finding 1). Findings 2–8 tracked in docs/DECISIONS.md 8–16 (Atlas rulings binding).
- In flight (Atlas Dev Team): Forge → Part A fixes (FK migration 002, demo default env, dev CORS both origins, 413 handler + Hunter assertion update, citation shape) then full M3 (version workflow, durable jobs, worker CLIs, admin knowledge routes with ADMIN_DEV_TOKEN, RAG pipeline, labeled local fakes: demo embedder + PGlite vector store, demo-rag mode). Canvas → fixes (503-as-message UX, instant-Escape, Vite loopback + fs.deny) then /admin Knowledge Base UI (other dashboard sections honest M4 placeholders).
- Not started: M4 (Chatwoot idempotent handoff keyed on sessionId, Supabase auth, full dashboard), M5 (validation/deploy prep). No git commits yet.

## Decisions (do not re-litigate)
- See docs/DECISIONS.md 1–16. Key: no Docker (PGlite local / Supabase prod); demo default local, rag default in code; labeled fakes allowed offline, never fake live AI; embeddings gemini-embedding-001 @768 cosine kalsada_knowledge_768; admin interim = ADMIN_DEV_TOKEN header, Supabase JWT in M4; dev servers loopback-only.
- File ownership: Forge=backend/ (incl. one assertion in test/e2e/acceptance.e2e.test.ts), Canvas=web/, Hunter/Sentinel=read-only+own test dirs.

## Key files
- `docs/SPEC.md`, `docs/DECISIONS.md` (binding rulings), `docs/ROADMAP.md`
- `backend/migrations/`, `backend/src/rag/types.ts` (ActiveKnowledgeSnapshot), `backend/seed/output/` (handbook.pdf + knowledge.html)
- `web/tests-e2e/live-chat.mjs` + `spot-checks.mjs` (Hunter patterns; live server 10-min background timeout — restart as needed)

## Dead ends (do not retry)
- team_delegate with stageId → TEAM_STAGE_UNAVAILABLE; omit stageId. Built-in browser screenshots unavailable → headless Chrome.
- Mocked-API frontend tests missed CORS/503 issues — always live-verify integration.

## Next steps
1. Collect Forge + Canvas results (if lost, check backend/src + web/src state and re-delegate only missing parts — do NOT redo completed work). Atlas re-runs typecheck/tests/builds; verify worker indexes handbook+knowledge.html and demo-rag answers cite correct versions.
2. Lean verification: Hunter live admin-flow + version-scenario check; Sentinel quick M3 review (activation atomicity, snapshot filter, SSRF, admin token). Fix findings.
3. M4/M5 LEAN: Chatwoot handoff + minimal dashboard + Supabase auth only as spec requires; skip extras (lead capture, DOCX if untested, OCR). Ask owner for Gemini+Qdrant keys for live RAG; Supabase+Chatwoot at M4. No deploy without approval.

## Open questions
- Credentials → default: continue with labeled local fakes until owner provides keys.

## Verification
- Known-good: `cd backend && npm run typecheck && npm run test` (29/29 pre-M3) · `cd web && npm run typecheck && npm run build`
- Run: backend `npm run dev` :8787 (needs .env AI_MODE=demo) · web `npm run dev` :5173

## Suggested skills
- `/handoff` — refresh before next context reset.





