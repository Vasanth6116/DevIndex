# Tech Stack
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `PRD.md`, `ROADMAP.md`, `SYSTEM_ARCHITECTURE.md`

---

## 1. Purpose of This Document

Every technology choice in this project is justified here — not because "it's what I already know," but because it's the right trade-off given the project's goals (learning IR fundamentals, resume defensibility, solo-developer constraints). Where "I already know MERN" *is* a legitimate reason (it is, partially), that's stated explicitly rather than hidden behind technical-sounding justification.

---

## 2. Backend Runtime & Framework

### Node.js

| Aspect | Detail |
|---|---|
| Purpose | JavaScript runtime for all backend services (crawler, text processor, indexer, ranking, search API) in Phases 1–3. |
| Advantages | Non-blocking I/O well suited to crawling (many concurrent HTTP requests); single language across frontend/backend reduces context switching; huge ecosystem (npm). |
| Disadvantages | Not ideal for CPU-heavy numerical work (embeddings, vector math) — this is *why* Phase 4 introduces Python rather than forcing everything into Node.js. Single-threaded event loop requires care with CPU-bound tasks (e.g., large-scale tokenization) — worker threads may be needed at scale. |
| Alternatives | Python (Django/FastAPI) end-to-end; Go; Java (Spring, given your placement targets include Java-heavy companies). |
| Why Chosen | Directly matches your existing MERN strength — the goal isn't to learn a new backend language from scratch, it's to demonstrate CS/IR depth *using* the stack you're strongest in. Node's async I/O model is also genuinely well-suited to a crawler's concurrency needs, so this isn't purely a convenience choice. |

**Should We Use?** ✅ Yes — for Phases 1–3. Python is introduced for Phase 4+ where it's the only credible ecosystem for embeddings/vector search (see Section 6).

---

### Express.js

| Tool | Purpose | Pros | Cons | Should We Use? |
|---|---|---|---|---|
| Express | REST API framework | Minimal, unopinionated, huge community, you already know it | Requires manual setup for things frameworks like NestJS give you (DI, structure) | ✅ Yes |
| NestJS | Structured Node.js framework (Angular-style) | Enforced architecture, built-in DI, TypeScript-first | Steeper learning curve, arguably overkill for this project's size | ⚠️ Consider later |
| Fastify | High-performance alternative to Express | Faster benchmarks, good plugin system | Smaller ecosystem, less familiar to you | ❌ Not now |

**Recommended Choice for This Project:** Express. Given your familiarity and the project's actual bottlenecks (IR algorithm quality, not HTTP framework overhead), Express keeps friction low. NestJS is worth learning as a *separate* skill-building exercise, not bundled into this project's critical path.

---

## 3. Database Layer

### MongoDB

| Aspect | Detail |
|---|---|
| Purpose | Primary data store: raw crawled pages, processed documents, inverted index, query logs. |
| Advantages | Flexible schema suits varied HTML/document structures across different source sites; you already know it; native JSON-like documents map naturally to crawled-page metadata. |
| Disadvantages | Not natively optimized for full-text search at scale (Atlas Search/`$text` exists but we're intentionally not relying on it — see Decision Log #4 in `SYSTEM_ARCHITECTURE.md`); no native vector search in self-hosted community edition (Atlas Vector Search exists but adds cost/complexity we avoid until justified). |
| Alternatives | PostgreSQL (with `tsvector` for full-text, `pgvector` for embeddings later — arguably a stronger single-database story for Phases 1–4); Elasticsearch as primary store (rejected — see Decision Log #4, it would remove your reason for existing as a project). |
| Why Chosen | Matches your existing MERN skill set; sufficient for storing raw pages/documents/index structures at project scale; the inverted index itself is hand-built application logic, not a MongoDB feature, so MongoDB is just acting as a flexible storage layer underneath your own IR code. |

**Recommended Choice for This Project:** MongoDB — with an explicit caveat documented in `DATABASE.md`: **we are not using MongoDB's built-in text search (`$text`) as the ranking mechanism.** That would silently reintroduce the wrapper trap. MongoDB stores the index structures; your code computes TF-IDF/BM25 scores.

### Redis

| Aspect | Detail |
|---|---|
| Purpose | Backing store for the BullMQ job queue (decouples crawler from indexer, per Decision #2 in architecture doc); optional caching layer for frequent queries. |
| Advantages | Extremely fast in-memory operations; BullMQ's standard, well-documented backing store; simple to run via Docker. |
| Disadvantages | Adds an operational dependency; in-memory means data loss risk without persistence configuration (acceptable for a job queue, not for primary data). |
| Alternatives | RabbitMQ (heavier, more features than needed); in-memory JS queue (no persistence, unsuitable once crawler runs are long-lived). |
| Why Chosen | Minimal footprint, directly needed for BullMQ, and a genuinely useful "caching" talking point for interviews (query result caching, in Phase 2+). |

**Recommended Choice for This Project:** ✅ Redis, via Docker, from Phase 1 onward.

---

## 4. Crawler-Specific Libraries

| Tool | Purpose | Pros | Cons | Should We Use? |
|---|---|---|---|---|
| Axios | HTTP client | Simple API, interceptors for retry logic, widely used | None significant for this use case | ✅ Yes |
| Cheerio | Server-side HTML parsing (jQuery-like API) | Fast, no browser overhead, great for static/SSR sites | Cannot execute JavaScript (see Architecture Decision #1) | ✅ Yes (default) |
| Playwright | Headless browser automation | Handles JS-rendered content, multi-browser support | Heavy (spins up a browser), slower per page, more resource-intensive | ⚠️ Fallback only, for specific JS-heavy domains |
| Puppeteer | Headless Chrome automation | Similar to Playwright, Chrome-only | Less flexible than Playwright, no clear advantage here | ❌ Not needed (Playwright preferred if a headless browser is ever needed) |
| `robots-parser` (npm) | Parse and respect `robots.txt` | Small, focused, does exactly one job well | None significant | ✅ Yes |
| BullMQ | Job queue for crawl scheduling/retries | Built on Redis, mature, good retry/backoff support, active maintenance | Requires Redis dependency | ✅ Yes |

**Recommended Choice for This Project:** Axios + Cheerio as the default crawling stack, `robots-parser` for compliance, BullMQ for queuing/retry — with Playwright reserved as a documented exception for specific JS-rendered doc sites. Full detail and implementation guidance in `CRAWLER.md`.

---

## 5. Text Processing & NLP Libraries

| Tool | Purpose | Pros | Cons | Should We Use? |
|---|---|---|---|---|
| `natural` (npm) | Tokenization, stemming (Porter/Lancaster), basic NLP | Pure Node.js, no external service dependency, good for learning internals | Less sophisticated than Python's NLP ecosystem (spaCy, NLTK); smaller community than Python equivalents | ✅ Yes, for Phase 1–2 |
| `compromise` (npm) | Lightweight NLP (POS tagging, etc.) | Fast, no dependencies | Less relevant to core IR needs (stemming/tokenizing) than `natural` | ❌ Not needed |
| Python NLTK / spaCy | Industry-standard NLP toolkits | Far more mature, better documented, industry-standard | Would require a Python service just for tokenization — disproportionate complexity for Phase 1–2 given Node.js already handles this adequately | ❌ Not now (Python is reserved for Phase 4+ embeddings, where it's unavoidable) |

**Recommended Choice for This Project:** `natural` — it directly supports Porter Stemmer implementation and tokenization within the same Node.js codebase, avoiding a premature polyglot split. Full detail, including Porter vs. Snowball stemmer trade-offs, is in `TEXT_PROCESSING.md`.

---

## 6. Future AI Stack (Phase 4–6)

| Tool | Purpose | Why Reserved for Later |
|---|---|---|
| Python | Host language for embedding/vector/RAG services | No mature Node.js equivalent to Sentence Transformers or FAISS; introducing it in Phase 4 is a deliberate, justified service boundary (Architecture Decision #3), not scope creep. |
| Sentence Transformers | Generate document/query embeddings | Industry-standard, pretrained models available, well documented, strong community support. |
| FAISS | Approximate nearest-neighbor vector search | Facebook/Meta-maintained, extremely fast, widely used in production RAG systems; free and local (no hosted vector DB cost). |
| ChromaDB | Alternative to FAISS — a more "batteries-included" vector database | Simpler API than raw FAISS, built-in persistence; slightly less raw performance than FAISS but much faster to get running. |
| OpenAI / Gemini API | LLM for RAG/AI Assistant phases | Mature APIs, good documentation, reasonable free/low tiers for student use. |

**Recommended Choice for This Project:** FAISS for the "I understand what's happening under the hood" learning value (it's a library, not a managed service, so you still touch the ANN algorithm surface); ChromaDB documented as the "faster to ship" alternative if time is tight in Phase 4. Full detail in `AI_EXTENSION.md`.

---

## 7. Frontend

| Tool | Purpose | Why Chosen |
|---|---|---|
| React | Search UI | Matches existing MERN strength; component model suits search-box + results-list + filters UI naturally. |
| Vite | Build tooling | Much faster dev server/build than Create React App (which is deprecated); minimal config. |
| Tailwind CSS | Styling | Rapid UI development without hand-writing CSS for a Google-like interface; widely used in industry. |
| Axios / Fetch | API calls to Search API | Straightforward; Axios chosen for consistency with backend crawler code (same library, less context switching). |

**Recommended Choice for This Project:** React + Vite + Tailwind. Full detail in `FRONTEND.md`.

---

## 8. Deployment & Infrastructure

| Tool | Purpose | Why Chosen |
|---|---|---|
| Docker | Containerize each service | Industry-standard; makes "runs on my machine" problems disappear; directly demonstrates a deployable, production-minded mindset. |
| Docker Compose | Local multi-service orchestration | Simplest way to run MongoDB + Redis + backend + frontend together locally and in a demo environment. |
| AWS (EC2, S3) | Hosting | Industry-standard cloud platform, has a free tier suitable for a student project's modest scale; directly relevant to companies you're targeting, many of which use AWS. |
| Nginx | Reverse proxy | Routes traffic to the right service, can serve static frontend assets, standard production pattern worth demonstrating. |
| GitHub Actions | CI/CD | Free for public repos, directly integrated with the GitHub repo hosting this project, demonstrates CI/CD literacy without extra infra cost. |

**Recommended Choice for This Project:** Docker + Docker Compose + a single EC2 instance (student-budget-appropriate) behind Nginx, with GitHub Actions running lint/tests on push and (optionally) building/pushing Docker images. Full detail in `DEPLOYMENT.md`.

---

## 9. Summary Stack Table

| Layer | Technology | Phase Introduced |
|---|---|---|
| Backend Runtime | Node.js | 1 |
| API Framework | Express | 1 |
| Primary DB | MongoDB | 1 |
| Queue/Cache | Redis + BullMQ | 1 |
| Crawling | Axios + Cheerio (+ Playwright fallback) | 1 |
| NLP | `natural` | 1 |
| Frontend | React + Vite + Tailwind | 1 |
| Embeddings | Python + Sentence Transformers | 4 |
| Vector Search | FAISS / ChromaDB | 4 |
| LLM | OpenAI / Gemini API | 5 |
| Containerization | Docker + Docker Compose | 1 (local), formalized at Deployment phase |
| Cloud Hosting | AWS (EC2, S3) | Deployment phase |
| Reverse Proxy | Nginx | Deployment phase |
| CI/CD | GitHub Actions | Deployment phase |

---

## Recommended Libraries

See per-section tables above — this document is itself the canonical library-justification reference for all other docs.

## Recommended Tools

| Tool | Purpose |
|---|---|
| Docker Desktop | Local container development |
| MongoDB Compass | Database inspection |
| Postman | API testing |
| VS Code + ESLint + Prettier | Consistent code style across a multi-month solo project |

## Recommended Folder Structure

```
developer-knowledge-search-engine/
├── docs/
├── services/
│   ├── crawler/            # Node.js
│   ├── indexer/             # Node.js
│   ├── search-api/           # Node.js/Express
│   └── embedding-service/     # Python (Phase 4+)
├── frontend/                  # React + Vite
├── infra/
│   ├── docker-compose.yml
│   └── nginx/
└── README.md
```

## Best Practices

- Justify every tool choice against the project's actual goals (learning IR + resume defensibility), not against "what's trendy."
- Keep the stack as small as it can be while still meeting requirements — every added tool is something you must be able to explain in an interview.
- Revisit this document if a Phase 2+ decision changes an earlier tool choice; keep it in sync with reality.

## Common Mistakes

- Choosing a tool because a YouTube tutorial used it, without understanding the trade-off against alternatives.
- Introducing Python earlier than necessary "because AI is cool," fragmenting the codebase before Phase 1–3 are solid.
- Over-indexing on trendy infra (Kubernetes, service mesh) that isn't justified at this project's actual scale.

## Learning Resources

- Official docs for each tool listed above (Node.js, Express, MongoDB, Redis, BullMQ, Cheerio) — always the primary source before tutorials.
- "Node.js Design Patterns" (Casciaro & Mammino) — useful for structuring the modular monolith cleanly.
- AWS Free Tier documentation — plan the deployment phase within student-budget constraints from the start.

## Future Improvements

- Evaluate PostgreSQL + `pgvector` as a potential single-database alternative to MongoDB + FAISS/ChromaDB once Phase 4 is reached, and document the trade-off even if MongoDB is retained.
- Evaluate NestJS as a structured-framework upgrade path if the Express codebase grows unwieldy.
- Evaluate managed vector DB options (Pinecone, Weaviate) as production alternatives to self-hosted FAISS/ChromaDB.

## Interview Questions

1. "Why MongoDB instead of PostgreSQL, given Postgres has strong full-text and vector search extensions?"
2. "Why didn't you just use MongoDB's built-in `$text` search?"
3. "Why is Python only introduced in Phase 4, and why not build the whole thing in Python from the start?"
4. "What would make you reconsider Express in favor of Fastify or NestJS?"
5. "Why Redis for the job queue instead of a simpler in-memory solution?"
