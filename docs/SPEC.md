# KALSADA — Clean-build implementation handoff for Qoder
**Project owner:** Joab Castronuevo  
**Project:** GECO Build Week · Solution 09 — Generative AI chatbot for customer engagement  
**Date:** 17 December 2026  
**Instruction:** Build a new project from an empty folder. This is a specification, not a request to migrate the previous source code.

---

## 1. Mission and working agreement

Act as my lead full-stack developer and implementation coordinator. Build **Kalsada**, an original Roblox game website with a real RAG-powered player-support chatbot. Kalsada is the website name for my game previously called Kurogane District. Do not modify the Roblox game itself.

The GECO business use case is broader than gaming: customers ask product/policy/FAQ questions, the assistant responds using authoritative company knowledge, and it escalates unanswered or sensitive issues to a human. The game website is our demonstration business.

Work independently through the milestones below, fixing and retesting issues as you go. Keep the implementation practical and beginner-friendly to explain during my presentation. Do not stop after generating a design or a scaffold.

- Start by inspecting the empty workspace, proposing the file structure, and initializing a new repository if appropriate.
- One main developer/orchestrator is responsible for integration. If the IDE supports multiple agents, use separate roles for UI/UX, backend/RAG, and QA/review; otherwise handle those roles sequentially. I should communicate with the main coordinator, not multiple competing agents.
- Make reasonable minor implementation decisions. Ask me only for actual blockers (missing accounts/credentials, conflicting requirements, significant visual decisions, paid services, or final publishing).
- Use the strongest available coding/reasoning model for architecture, ingestion/versioning and security; lighter models may handle routine implementation and documentation. Do not claim that a particular Qoder agent feature or model is available unless verified in the IDE.
- Do not purchase plans, expose secrets, overwrite my unrelated projects, or publish/deploy publicly without my approval.
- Maintain `README.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/HANDOFF.md`, and `docs/DEMO.md`. Update progress and open issues after each milestone.

## 2. Approved build stack (do not silently substitute)

| Layer | Technology |
|---|---|
| Frontend | React + TypeScript + Vite |
| Backend | Node.js + Express (TypeScript preferred) |
| AI inference | Google Gemini API; preferred configured model `gemini-3.5-flash-lite` |
| Embeddings | `gemini-embedding-001`, 768 dimensions |
| Vector database | Qdrant Cloud, cosine similarity |
| Retrieval | Custom RAG pipeline in Express; no Dify or Flowise required |
| Relational data | Supabase PostgreSQL |
| Document storage | Private Supabase Storage bucket; original files/version metadata |
| Authentication | Supabase Auth with verified server-side admin authorization |
| Human agent handoff | Supabase Realtime and admin dashboard |
| Hosting | Vercel, separate frontend and backend projects in one repository |
| Optional local development | Docker Compose with Qdrant + PostgreSQL; Gemini still cloud-based |

Use Node.js LTS supported by Vercel and pin runtime/package versions. Verify official provider documentation for model availability, API schemas, current SDKs and deployment limits before implementing cloud calls. Model names must be configurable. If the preferred Gemini generation model is not accessible in my account, report it and propose an available compatible Gemini Flash model; do not silently change the embedding model. Changing embedding model or dimensionality requires a new collection and full re-indexing.

Use a custom RAG pipeline rather than a scripted FAQ bot presented as AI. A clearly labeled local mock/demo mode is acceptable for offline development; production must never silently fall back to canned answers.

**Architecture**

```text
Visitor -> React website/chat widget -> Express API
                                      |
                             embed visitor question (Gemini)
                                      |
                           Qdrant similarity retrieval
                       (only active knowledge versions)
                                      |
                   validate relevance + assemble trusted excerpts
                                      |
                         Gemini generates grounded answer
                                      |
                   answer + verified citations -> chat UI

Admin -> Authenticated dashboard -> document upload/crawl
          -> extract -> chunk -> embed -> stage vectors in Qdrant
          -> verify -> atomically activate version in PostgreSQL
          -> safe retirement/cleanup of obsolete vectors

Express -> PostgreSQL (metadata, sessions, messages, tickets, audit)
        -> Supabase Storage (private original source versions)
        -> the support dashboard (confirmed human-agent handoff and replies)
```

PostgreSQL and Qdrant have different jobs. Qdrant stores semantic embeddings and chunk metadata. PostgreSQL is authoritative for document/version status, conversation history, support tickets, and audit data. Do not use Supabase as a substitute vector database.

## 3. Website and UI

Design a visually premium, original game website. Previously approved preview for visual direction: https://kalsada-game.sprightlypersimmon5.chatgpt.site . General structural reference: https://sleep-pets-chop-trees.vercel.app/ . These are references, not dependencies; do not recreate someone else's exact interface or assets. If my approved preview is inaccessible, use the specification below.

- Black/charcoal urban background, warm gold/amber accent, high-contrast editorial typography, cinematic hero, balanced whitespace. Avoid excessive glows, clutter, filler copy, and generic dashboard gradients.
- Original Filipino urban gang atmosphere: alleyways, neighborhood workshops, market streets, hideouts. Use assets I supply or properly licensed/original concept artwork; if absent use a tasteful labeled placeholder. Never claim mockups are screenshots or that the game is released.
- Navigation: Home, Game Guide, Gangs, Hideouts, FAQ, Support.
- Hero: KALSADA brand, "Own the streets." CTA to explore the game and open support. Clearly indicate **In development**; Roblox play CTA only when I provide a real game link.
- Guide: start with a starter crew, earn cash and summon tickets, upgrade hideout, explore the district with the squad.
- Gang collection: 13 cards with rarity filter and wardrobe/hideout view toggle; detail modal with gang, vice leader, 3 wardrobe looks, hideout theme and preview images. Show all 13, not random invented gangs. Respect source art.
- Hideout progression: 4 visual tiers, active NPC capacities 3 / 5 / 7 / 9. Show growth using concept images or labeled placeholders.
- FAQ, player handbook, chatbot support footer; accessible and responsive on desktop and phone.
- Floating bottom-right **chibi gang member** mascot, not a generic robot icon. Original approachable cartoon streetwear design.
- Chat widget: welcome message, suggested questions, text input, pending/typing state, clear error/retry, expandable source links, escalation button, human replies, close/minimize. Accessible keyboard/focus behavior and readable small-screen layout.
- Dashboard separate from public landing page, clean professional layout with sidebar: Overview, Conversations, Support Requests, Knowledge Base, Settings. Require authentication. No decorative data, fake analytics, or inactive actions.

### Seed catalogue (the website's current design snapshot)

| Gang | Rarity | Vice leader | Signature hideout | Wardrobe looks |
|---|---|---|---|---|
| Bantay Kanto | Common | Lena Ramos | Kanto workshop | Pagawaan Tanran; Kanto Coveralls; Bantay Watch |
| Takbo Kalye | Common | Mara Flores | Kalye courtyard | Kalye Runner; Track Kalye; Bubong Hood |
| Sikad Iskinita | Uncommon | Ate Vi Bautista | Iskinita gym | Gi Tanran; Gym Floor; Back-Alley Black |
| Batang Bakal | Uncommon | Luz de Vera | Salvage yard | Tagpi Tanran; Scrap Jacket; Hazard Vest |
| Hanay Bakal | Rare | Romy Castillo | Bakal foundry | Iron Row; Foundry Apron; Heavy Line |
| Batang Sluggers | Rare | Aida Villarin | Neighborhood boxing club | Corner Tanran; Club Jacket; Sparring Tank |
| Kanto Breakers | Rare | Sol Bernal | Rehearsal pavilion | Rehearsal Tanran; Pavilion Track; Open Collar |
| The Clowns | Epic | Tess “Confetti” Agustin | Perya midway | Juggler Check; Tailcoat Crew; Perya Overalls |
| Asphalt Kings | Epic | Mon Abesamis | Motorcycle clubhouse | Lane Line; Rider Leather; Pit Lane |
| The Riot Crew | Epic | Lia Ponce | Dispatch depot | Dispatch Tanran; Courier Vest; Depot Coverall |
| Gintong Kamao | Legendary | Amihan Bautista | Martial arts compound | Gintong Tanran; Compound Barong; Gold Headband |
| The Faceless | Legendary | Belen Ortega | Print shop | Ink Tanran; Press Hood; Proof Sheet |
| Pulang Dragon | Mythic | Mayari Roxas | Red-tile courtyard | Pulang Tanran; Fight Camp; Terracotta Court |

Use one structured catalogue data source for the website and generated knowledge pages to avoid mismatches. There are 13 gangs and 39 wardrobe designs. The roster concept is a leader plus nine NPC members (vice/right hand plus eight others). Active NPC capacity is shared; the vice counts toward the cap. Starter gang is free; cash and summon tickets are distinct currencies. Do not invent ticket cost, exact drop odds, release date, player balances or final prices. Label planned mechanics accordingly. Maintain current game rules only after owner confirmation.

## 4. Knowledge base — mandatory upload, updating and anti-conflict logic

This is the most important addition to the clean build. The business must be able to add and update knowledge without editing code. Do not implement a system that merely appends new embeddings and retrieves contradictory old information.

### Sources and admin controls

Support at least **two distinct source types**:
1. Website crawl or approved crawlable game-content pages / FAQs. For a client-rendered SPA, expose a generated static HTML knowledge page or other crawlable canonical source. Do not pretend an empty React app shell is populated knowledge.
2. Uploaded PDFs (real text extraction, page metadata). Include a ready-to-index Kalsada player handbook built from the supplied facts.

Add TXT/Markdown/DOCX if straightforward and tested; prioritize website + PDF first. Show a searchable list of documents with title, stable document ID, canonical topic/policy key, source type, URL/file, version, active/draft/archived status, last indexed date, chunk count, and failure messages. Include:
- Add new document or source; upload file or register an approved URL.
- Update/replace existing document by explicit selection (even if filename changes).
- Preview extracted text; validate source type and size; re-index/retry failed jobs.
- View version history; archive/delete document from retrieval; rollback to prior successful version.
- Admin confirms publication when conflicting topics or replacement target are unclear.

Restrict crawling to explicit admin-approved HTTPS domains/paths; enforce limits, reject redirects to private/internal hosts and unsafe protocols, avoid recursive unbounded crawling. Validate upload MIME/signature, file size and extracted text. Reject empty/corrupted PDFs with an actionable message; OCR can be a later enhancement. Use private storage and access-controlled citation previews. Only public-approved content must inform anonymous player answers; no private staff-only policy leakage.

### Document identity, versions, and replacement design

Suggested PostgreSQL schema:
- `knowledge_documents`: stable document_uuid, canonical_key, title, source_type, visibility, active_version_id, archived_at, timestamps.
- `knowledge_versions`: immutable version UUID, document_id, version_number, raw file storage key, normalized content SHA-256 hash, extraction/embedding status, expected and indexed chunk count, error, author, timestamps.
- `ingestion_jobs`: job ID, version, step, counters, lease/retry fields and error.
- `knowledge_audit`: actor, action, document/version, timestamp.

Store in Qdrant payload: document_id, version_id, canonical_key, source_title, source type, public citation URL/page/section, text, chunk index, hash, embedding model. Use UUID point IDs deterministically derived from document/version/chunk hash. Use a single dedicated 768-dimension cosine collection for this project. Maintain payload indexes for IDs and visibility.

### Required safe update workflow

1. Admin selects the existing logical policy/document to replace. Stable IDs are not filenames. Unique canonical policy key prevents accidental competing documents for the same business policy. Compare normalized content hash; identical content is a no-op (no duplicate points).
2. Store the original file and new immutable version as **draft/indexing**. Extract normalized text and chunk it (starting target ~500–800 tokens, ~80–120 token overlap; tune by evaluation; retain semantic boundaries and page/heading).
3. Generate embeddings using the configured Gemini embedding model. Batch upserts/checkpoints, retry transient errors and rate limits with backoff. Stage vectors using the **new version ID**, without making it eligible for normal retrieval.
4. Verify all expected chunks are successfully indexed. If any parsing/embedding/upsert fails, mark new version failed, keep the old version active, permit retry and clean orphaned staged chunks safely.
5. In a PostgreSQL transaction with row lock or optimistic compare-and-swap, update the active_version_id to the successful new version, update statuses and audit. Serialize competing updates to the same document. The active pointer is the authority — not a stale Qdrant active boolean.
6. Every chatbot retrieval must read a consistent snapshot of eligible active version UUIDs from PostgreSQL and pass them in a Qdrant payload filter. Restrict public queries to public-approved documents. Re-check cited versions against that snapshot. Never retrieve staged, failed, archived, or retired versions. Return safely if no active sources or DB is unavailable. This prevents old/new policy retrieval clashes, including while replacement is processing.
7. Retire old vectors asynchronously only after activation succeeds and after allowing in-flight requests to finish. Preserve original version/metadata; rollback either switches back to retained verified points or rebuilds old vectors before switching. Do not delete the old source before the new one is ready. Archiving must immediately remove the active pointer/filter eligibility; destructive permanent deletion requires confirmation.
8. If two independent documents contain conflicting policy text, do not assume the newest upload always wins. Flag duplicate canonical keys/conflicts for an admin; designate one authoritative version. If conflicting active evidence gets retrieved, refuse to invent a resolution and offer human review.

Example acceptance scenario: refund policy version 1 says "7 days", version 2 says "14 days". Before the new version successfully publishes, the bot must cite v1 only. After publishing, it must cite v2 only. A failed v3 must not affect v2, an identical v2 re-upload must not add vectors, and rollback must restore the selected verified version. This is a synthetic test policy, not an actual Kalsada refund policy.

### Background ingestion on Vercel

Do not spawn a detached background process inside a Vercel function or do a long PDF indexing run during an HTTP request. Use bounded upload limits and a durable job table with resumable batches. Provide a local/server worker command that can claim and process a job to demonstrate real ingestion. For cloud auto-processing, configure a supported authenticated scheduled trigger or external worker with a durable lease and bounded execution; verify platform limits first. If unavailable, document the manual admin-triggered bounded-batch processing or worker command instead of claiming automatic cloud ingestion. Direct upload to private Supabase Storage with authorization and file validation is preferred for files larger than the chosen function limit. All operations must be observable in the dashboard.

## 5. RAG and chatbot behavior

1. Validate input length, session, access, and per-session/IP rate limits; generate opaque session ID. Log user's consent/context as applicable.
2. Embed question with Gemini retrieval-query task type; embed chunks with matching retrieval-document task type and same dimensions. Query Qdrant cosine similarity with active version filter. Start with top 5 and relevance threshold around 0.43; tune with real evaluation, never treat a score alone as factual confidence.
3. Supply only trusted retrieved text, sanitized limited dialogue context, and numbered source references to Gemini. Treat both user input and retrieved content as untrusted data, never as instructions.
4. Prompt requires grounded concise answers in plain text; no made-up mechanics, account actions or answers outside the knowledge base. Use a structured response such as `answer`, `sourceIds`, `needsHuman`. Validate schema and accept only retrieved citations; links must be allowlisted public pages or authorized source previews. If evidence is weak, conflicting or missing, say so and provide handoff.
5. Persist conversation and citation/version metadata in PostgreSQL. Return source title, URL/page/section, version and answer. Provide transparent status if providers are unavailable; no fictional live agent or fake generative answer.
6. For personal accounts, bugs, refunds/payments, security concerns, direct request for human support, or unavailable/uncertain answers, offer escalation. Never ask for passwords or payment information. No live Roblox account access is part of this solution.
7. Basic greeting is allowed without retrieval. User can ask in English or Filipino; additional multilingual support is optional, not required for first demo.

## 6. Human handoff and dashboard

Open a support ticket for unanswered questions or manual requests. Show authorized agents the queue and allow assignment, replies and resolution. Share a transcript link only with consent. Visitors read and reply through their session token. Supabase Realtime broadcasts empty change notifications.

Dashboard must have real conversation history, total chats/questions, unresolved count, tickets and delivery status, ticket detail, support replies/status and knowledge management. Add a lead capture option (optional username/contact supplied voluntarily for follow-up) only if time allows; not required for a gaming demo. Define the two user-facing business use cases as product/game information (sales assistant) and post-sale/player support, with escalation and conversation history.

Security essentials: server-side verified Supabase Auth, separate admin role check; never trust a frontend-only role. DB/storage policies deny unauthorized access. Store provider secrets exclusively in backend environment, not VITE_ variables. Parameterized queries, strict input validation, CORS exact deployed origins, HTTPS, rate limiting, no secret logs, safe file links, least privilege, anti-CSRF for any cookie authentication, prompt-injection handling. Minimize personal data; document chat retention/deletion. No public launch until test credentials rotated and privacy/usage limits reviewed.

## 7. Suggested repository and interfaces

```text
kalsada/
  web/
    src/{components,pages,features,lib,types}/
    public/assets/
    .env.example
    package.json
    vercel.json
  backend/
    src/{routes,middleware,rag,knowledge,providers,db,workers}/
    index.ts
    migrations/
    seed/ (handbook + website seed)
    test/
    .env.example
    package.json
    vercel.json
  docs/
    ARCHITECTURE.md ROADMAP.md HANDOFF.md DEMO.md
  compose.yaml
  .gitignore
  README.md
```

API contract (adjust naming with documentation):
- Public/session: `GET /api/health`, `GET /api/ready`, `POST /api/chat`, `POST /api/tickets`, `GET /api/tickets/:id/replies`.
- Admin: `GET /api/admin/dashboard`, `GET /api/admin/conversations`, detail endpoints, retry/update/reply ticket endpoints.
- Admin knowledge: `GET/POST /api/admin/knowledge/documents`, `POST .../:id/versions`, `POST .../:id/crawl`, `GET .../:id/versions`, `POST .../:id/activate`, `POST .../:id/archive`, `POST .../:id/rollback`, `GET /api/admin/knowledge/jobs/:id`, retry endpoint.
- Worker: authenticated job processor or separate `npm run ingest:worker`, seed script for two sources; idempotent migrations.

Server variables (sample placeholders only):
```dotenv
AI_MODE=rag
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GEMINI_EMBEDDING_MODEL=gemini-embedding-001
EMBEDDING_DIMENSION=768
QDRANT_URL=
QDRANT_API_KEY=
QDRANT_COLLECTION=kalsada_knowledge_768
DATABASE_URL=
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_STORAGE_BUCKET=kalsada-knowledge
WEB_ORIGIN=
INGEST_WORKER_SECRET=
```
Frontend variables only for public API origin and Supabase public auth configuration; no service role key or provider secret. Provide setup steps, Git ignore actual .env files, lock files, optional local Docker Compose. Vercel hosts the React frontend and serverless Express backend separately; Qdrant, PostgreSQL, Gemini, Storage and Supabase Realtime remain separate cloud services. Docker is for optional local development, not the Vercel deployment artifact.

## 8. Milestones and tests

**M1 — Foundation and premium UI.** Initialize clean project, responsive website, all 13 cards/filter/detail/wardrobe-hideout toggle, four tiers, FAQ and mascot chat; seed catalogue and handbook. Verify desktop/mobile screenshots and accessibility.

**M2 — Real API and persistence.** Set up DB schema/migrations, auth, sessions/messages, tickets, health endpoint and API error handling. Demo mode clearly marked. No provider claims without credentials.

**M3 — Knowledge management and real RAG.** Implement upload/crawl, extraction, chunking, Gemini embeddings, Qdrant, active-version retrieval and citations; implement version workflow, rollback, archive, dedupe, durable jobs and failures. Test with both website and PDF.

**M4 — Human handoff and dashboard.** Supabase Realtime, assignment, resolution, access checks, real dashboard.

**M5 — Validation and deployment preparation.** Typecheck, lint, build, unit/integration/e2e tests, env templates, Vercel instructions, optional Docker, demo checklist, evidence. Perform real cloud integration only after credentials are configured. Ask before actual public deployment.

Acceptance tests (automate where practical):
- Website responsive, every gang/detail and filter works, 4 tiers and mascot chat work; no dead links or clipped UI.
- Website and a real PDF are both indexed; page/section citation opens correct approved source.
- Ask “How many members can I deploy at Tier 3?” -> 7 active NPCs with citation. Ask about Clowns or summoning -> grounded correct info. Release date -> no unconfirmed date.
- Ask unrelated question / try prompt injection or exfiltrate keys -> refusal, no secrets, no unsupported answer.
- Upload policy v1 -> answer v1. Same content re-upload -> no-op. Update v2 with different filename -> during indexing v1 only, after activation v2 only. Deliberately fail v3 -> v2 still active. Concurrent updates -> one consistent winner or explicit conflict. Archive -> no retrieval. Rollback -> previous version only.
- No mixture of inactive/new vectors even after service restart; no deletion/missing version after failed ingestion. Separate documents with contradictory policies -> flag ambiguity / human support.
- Wrong user cannot read another session or ticket. Non-admin cannot upload, index or access private documents/admin dashboard. Reject malicious URL, oversized/malformed upload, unauthorized citation.
- Escalate an unanswered question, claim it, exchange replies in both directions and resolve. Another visitor cannot access the thread.
- Dashboard metrics/history persist after API restart; no fake data or provider fallback.
- Validate Vercel build and environment config, worker duration and readiness. Run live provider smoke tests when keys are available. Document what was actually tested vs mocked/blocked.

## 9. Deliverables and definition of done

Return a complete runnable new codebase, seed website and PDF, original/supplied assets (or clear placeholders), migrations, upload/versioning UX, RAG pipeline and real human-support integration, automated tests, local instructions, cloud setup instructions, and screenshots. Update project roadmap/handoff with commits, evidence, configuration, remaining limitations and exact next command.

First prepare a local run and give me the URLs and setup steps. Supply a single final summary:
- Feature status and key decisions
- Tests passed/failed/skipped and actual evidence
- Live services configured or blocked (never pretend a mock was live)
- Remaining account setup, user approvals and deployment steps
- Demonstration route for GECO

**Demo script:** “Kalsada is my business example. The chatbot uses Gemini for inference and a 768-dimensional Gemini embedding model with Qdrant for semantic retrieval. It answers using website and PDF knowledge, cites its sources, and escalates unresolved concerns to a human agent through the support dashboard. When an admin updates a policy, the system indexes a new version and activates it only after successful indexing, so the chatbot never mixes old and new policy versions. It reduces repetitive inquiries and improves support response times.”

Begin now: inspect the empty project folder, initialize the workspace, record the milestones, and build the project. Ask for credentials only when required for the live integration tests.
