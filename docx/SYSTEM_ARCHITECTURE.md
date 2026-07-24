# System Architecture
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `PRD.md`, `ROADMAP.md`, `TECH_STACK.md`

---

## 1. Architectural Overview

This document describes the target architecture across the full roadmap (Phases 1–6), while clearly marking which components exist in **Phase 1–2 (MVP)** versus which are introduced **later**. Building the full picture up front — even for unbuilt phases — is intentional: it lets us make Phase 1 decisions (e.g., document schema, service boundaries) that won't need to be torn up later.

### 1.1 High-Level Component Diagram (Full Vision, Phases 1–6)

```
                                   ┌─────────────────────┐
                                   │   Trusted Sources    │
                                   │ (Docs, Blogs, EDU)   │
                                   └──────────┬───────────┘
                                              │ HTTP(S)
                                              ▼
                                   ┌─────────────────────┐
                                   │       CRAWLER         │  (Node.js)
                                   │  - URL Queue           │
                                   │  - robots.txt checker  │
                                   │  - Rate limiter         │
                                   │  - Retry/backoff        │
                                   └──────────┬───────────┘
                                              │ raw HTML
                                              ▼
                                   ┌─────────────────────┐
                                   │   RAW STORAGE          │  (MongoDB)
                                   │  raw_pages collection  │
                                   └──────────┬───────────┘
                                              │
                                              ▼
                                   ┌─────────────────────┐
                                   │  TEXT PROCESSOR        │  (Node.js)
                                   │  - HTML cleaning        │
                                   │  - Tokenization          │
                                   │  - Stop word removal      │
                                   │  - Stemming                │
                                   └──────────┬───────────┘
                                              │ clean tokens
                       ┌──────────────────────┼───────────────────────┐
                       ▼                                              ▼
          ┌─────────────────────┐                       ┌───────────────────────┐
          │   INVERTED INDEX      │  (Phase 1–2)          │  EMBEDDING SERVICE      │  (Phase 4+, Python)
          │  - Term → Posting     │                       │  - Sentence Transformers │
          │  - Positional data    │                       │  - Vector generation      │
          └──────────┬───────────┘                       └───────────┬───────────┘
                     │                                                │
                     ▼                                                ▼
          ┌─────────────────────┐                       ┌───────────────────────┐
          │  RANKING ENGINE        │◀──────hybrid────────│   VECTOR DB (FAISS/     │
          │  - TF-IDF / BM25        │      scoring         │   ChromaDB)              │
          │  - Source weighting      │                     └───────────────────────┘
          │  - Freshness signal        │
          └──────────┬───────────┘
                     │
                     ▼
          ┌─────────────────────┐
          │     SEARCH API           │  (Express / Node.js)
          │  - /search                 │
          │  - /suggest                │
          │  - /health                  │
          └──────────┬───────────┘
                     │ REST/JSON
                     ▼
          ┌─────────────────────┐          ┌────────────────────────┐
          │      FRONTEND             │          │   RAG / AI ASSISTANT     │ (Phase 5–6)
          │  React SPA                 │◀────────│   LLM + retrieved context │
          └─────────────────────┘          └────────────────────────┘
```

### 1.2 Phase 1–2 Scope (What Actually Gets Built First)

```
Trusted Sources → Crawler → MongoDB (raw) → Text Processor → Inverted Index
                                                                     │
                                                                     ▼
                                                            Ranking (TF-IDF→BM25)
                                                                     │
                                                                     ▼
                                                              Search API (Express)
                                                                     │
                                                                     ▼
                                                              React Frontend
```

Everything to the right of "Vector DB" and below "RAG/AI Assistant" in the full diagram is **Phase 4+** and is explicitly out of scope until Phases 1–2 are complete and demoable (see `PRD.md` non-goals and `ROADMAP.md` phase gating).

---

## 2. Component Breakdown

### 2.1 Crawler

**Responsibility:** Fetch HTML from whitelisted domains, respecting crawl etiquette, and hand raw content downstream for storage.

**Key sub-responsibilities:**
- Maintain a URL frontier (queue) seeded from a curated domain list.
- Check and cache `robots.txt` per domain before crawling.
- Deduplicate URLs (via normalized-URL hashing) before enqueueing.
- Rate-limit per domain (e.g., max 1 request/second per host).
- Retry failed requests with exponential backoff; isolate per-URL failures so one bad page doesn't halt the crawl job.
- Support scheduled incremental recrawls (Phase 1 can be manual/on-demand; Phase 2 introduces scheduling).

**Full detail:** see `CRAWLER.md`.

### 2.2 Text Processor / Indexer Pipeline

**Responsibility:** Convert raw HTML into clean, structured, searchable tokens, and build/maintain the inverted index.

**Pipeline stages:**
```
Raw HTML
  → HTML cleaning (strip nav/ads/footer via Cheerio + heuristics)
  → Tokenization
  → Lowercasing / normalization
  → Stop word removal
  → Stemming (Porter Stemmer, Phase 1)
  → Term → Document posting list updates (Inverted Index)
```

**Full detail:** see `TEXT_PROCESSING.md` and `INDEXING.md`.

### 2.3 Ranking Engine

**Responsibility:** Score and order documents matching a query.

**Phase 1:** TF-IDF cosine similarity between query vector and document vectors.
**Phase 2:** BM25 scoring + source-authority multiplier + freshness decay factor.
**Phase 4+:** Hybrid scoring — combine BM25 (lexical) score with cosine similarity over embeddings (semantic), typically via a weighted sum or reciprocal rank fusion.

**Full detail:** see `RANKING.md`.

### 2.4 Search API

**Responsibility:** Expose the search functionality over HTTP as a clean REST interface; the sole entry point the frontend (and future RAG service) talks to.

**Core endpoints (Phase 1):**
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/search?q=...&page=...` | Execute a search query, return ranked, paginated results |
| GET | `/api/health` | Health check for monitoring |

**Later endpoints (Phase 2+):**
| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/suggest?q=...` | Autocomplete suggestions |
| GET | `/api/related?docId=...` | Related document recommendations (Phase 3) |
| POST | `/api/ask` | RAG-powered Q&A (Phase 5) |

**Full detail:** see `SEARCH_API.md`.

### 2.5 Database Layer

**Responsibility:** Persist raw crawled content, processed documents, the inverted index, and (later) query logs and vector metadata.

**Phase 1 Collections (MongoDB):**
- `raw_pages` — raw HTML + crawl metadata (URL, crawl timestamp, HTTP status, domain).
- `documents` — cleaned/processed document records (title, cleaned text, source type, URL, last-updated).
- `inverted_index` — term → posting list (document IDs, term frequency, positions).

**Full detail:** see `DATABASE.md`.

### 2.6 Frontend

**Responsibility:** Provide the user-facing search interface.

**Phase 1:** Simple React SPA — search box, results list with title/snippet/URL/source-type badge.
**Phase 2+:** Autocomplete, filters (by source type), dark mode, infinite scroll.

**Full detail:** see `FRONTEND.md`.

### 2.7 Future AI Layer (Phase 4–6)

**Responsibility:** Introduce semantic understanding and generative capabilities on top of the classical search foundation.

- **Embedding Service** (Python, Sentence Transformers) — generates vector embeddings for documents and queries.
- **Vector Database** (FAISS for in-memory/local scale, or ChromaDB for a more managed local vector store) — stores embeddings, supports approximate nearest-neighbor search.
- **RAG Orchestrator** — retrieves top-K relevant chunks (hybrid: lexical + semantic), constructs a grounded prompt, calls an LLM (OpenAI/Gemini), returns a cited answer.

**Full detail:** see `AI_EXTENSION.md`.

### 2.8 Deployment Layer

**Responsibility:** Package and run the system reliably outside of local development.

- **Docker** — containerize each service (crawler, search-api, frontend, and later the Python embedding service) independently.
- **Docker Compose** — orchestrate multi-container local/staging runs.
- **AWS** — host the deployed demo (e.g., EC2 or ECS for services, S3 for static frontend assets, or a simpler single-EC2-instance deployment for a student-budget setup).
- **Nginx** — reverse proxy in front of the Search API and frontend; handles routing and can serve as a simple load balancer if scaled later.
- **GitHub Actions** — CI/CD: run tests/lint on push, build Docker images, optionally deploy.

**Full detail:** see `DEPLOYMENT.md`.

---

## 3. Inter-Service Communication

### 3.1 Phase 1–2 (Monolith-leaning, Node.js only)

In Phase 1–2, the Crawler, Text Processor, Indexer, and Ranking Engine can reasonably live as **modules within a single Node.js codebase** (or a small number of services) communicating via direct function calls or a lightweight job queue (BullMQ backed by Redis), rather than full network-separated microservices. This is a deliberate simplicity choice — see Decision Log #2.

```
[Crawler Module] --(enqueue job)--> [BullMQ/Redis Queue] --(process job)--> [Indexer Module]
                                                                                    │
                                                                                    ▼
                                                                          [MongoDB: inverted_index]
```

### 3.2 Phase 4+ (Polyglot, Node.js + Python)

Once embeddings are introduced, a genuine service boundary is required, since Sentence Transformers/FAISS are Python-ecosystem tools without mature Node.js equivalents.

```
[Search API (Node.js)] --HTTP/REST--> [Embedding Service (Python/FastAPI)]
        │                                       │
        │                                       ▼
        │                              [FAISS / ChromaDB]
        ▼
[MongoDB: documents, inverted_index]
```

**Communication protocol:** REST over HTTP/JSON for simplicity and debuggability (gRPC is a documented future consideration for lower-latency inter-service calls, but adds complexity not justified at this project's scale — see Decision Log #3).

---

## 4. Data Flow — End-to-End Search Query (Phase 1–2)

```
User types query in React frontend
        │
        ▼
GET /api/search?q=useEffect+cleanup
        │
        ▼
Search API receives request
        │
        ▼
Query goes through same Text Processing pipeline as documents
(tokenize → stop word removal → stemming) — ensures query/doc term matching
        │
        ▼
Ranking Engine looks up matching terms in Inverted Index
        │
        ▼
Candidate documents scored via BM25 + source weight + freshness
        │
        ▼
Top-K results sorted, paginated
        │
        ▼
JSON response: [{ title, snippet, url, sourceType, score }, ...]
        │
        ▼
React frontend renders result list
```

---

## 5. Sequence Diagram — Crawl → Index Pipeline

```
Scheduler        Crawler          MongoDB        TextProcessor      Indexer
    │                │                │                 │               │
    │──trigger crawl►│                │                 │               │
    │                │──check robots.txt (per domain)   │               │
    │                │──fetch page───►│                 │               │
    │                │◄──HTML─────────│                 │               │
    │                │──store raw────►│                 │               │
    │                │                │──clean/queue───►│               │
    │                │                │                 │──tokenize     │
    │                │                │                 │──stem         │
    │                │                │                 │──emit tokens─►│
    │                │                │                 │               │──update
    │                │                │                 │               │  posting lists
    │                │                │                 │               │──write────►MongoDB
```

---

## 6. Engineering Decision Log

### Decision #1 — Crawler Framework

**Problem:** Need to choose an HTML-fetching/parsing approach for the crawler.

**Options Considered:**
- Axios + Cheerio (HTTP client + server-side HTML parser, no JS execution)
- Puppeteer (headless Chrome, full JS rendering)
- Playwright (headless browser, full JS rendering, multi-browser)

**Chosen Option:** Axios + Cheerio, as the default; Playwright reserved for specific domains that require JS rendering.

**Reason:** Most target documentation sites (MDN, official docs, engineering blogs) are server-side rendered or statically generated (many use static site generators like Docusaurus, Jekyll, Hugo). Cheerio is dramatically lighter-weight and faster than spinning up a headless browser per page, which matters when crawling thousands of pages on student-project infrastructure.

**Trade-offs:** Cheerio cannot execute JavaScript, so any client-side-rendered documentation site (some React-based doc sites that hydrate content client-side) will return incomplete content. This is an accepted limitation for Phase 1.

**Future Considerations:** Introduce a hybrid crawler — attempt Cheerio first, detect near-empty content extraction, and fall back to Playwright for that specific domain. Document this exception list explicitly rather than defaulting all crawls to a headless browser (which would be needlessly slow).

---

### Decision #2 — Service Architecture: Modular Monolith vs. Microservices (Phase 1–2)

**Problem:** How to structure Crawler, Text Processor, Indexer, Ranking, and Search API — as separate networked microservices, or as modules within fewer deployable units?

**Options Considered:**
- Full microservices (each component its own service, own deployment, own DB connection)
- Modular monolith (clear internal module boundaries, single or few deployable Node.js processes)

**Chosen Option:** Modular monolith for Phase 1–2, with a job queue (BullMQ + Redis) decoupling the Crawler from the Indexer.

**Reason:** True microservices add operational overhead (service discovery, network failure handling, distributed tracing) that isn't justified at this project's data/traffic scale, and for a solo developer, this overhead slows learning-relevant work without adding resume value proportional to the effort. The *module boundaries* are still kept clean (separate folders/packages, clear interfaces) so that splitting into real services later (Phase 4, when Python is introduced) is straightforward.

**Trade-offs:** Less "impressive-sounding" architecture on paper than "12 microservices," but a working, well-reasoned modular monolith is significantly more defensible in an interview than a distributed system you can't fully explain or that doesn't actually work end-to-end.

**Future Considerations:** Phase 4 naturally forces a real service boundary (Node.js ↔ Python), which is documented in Decision #3.

---

### Decision #3 — Inter-Service Communication Protocol (Phase 4+)

**Problem:** Once a Python embedding/vector-search service is introduced, how should it communicate with the Node.js Search API?

**Options Considered:**
- REST over HTTP/JSON
- gRPC (Protocol Buffers)
- Message queue (e.g., RabbitMQ) for async communication

**Chosen Option:** REST over HTTP/JSON.

**Reason:** REST is simpler to implement, debug, and demo — critical for a solo student project with limited time. It's also universally understood by interviewers without additional protocol explanation. Latency overhead of REST/JSON vs. gRPC is negligible at this project's query volume.

**Trade-offs:** gRPC would offer lower latency and strongly-typed contracts (useful at real production scale), and a message queue would offer better resilience to the embedding service being temporarily unavailable. Both are documented as valid production alternatives.

**Future Considerations:** If Phase 6 introduces heavier real-time AI Assistant traffic, revisit gRPC or an async queue-based pattern for the embedding service calls.

---

### Decision #4 — Inverted Index: Build vs. Buy

**Problem:** Should the inverted index be hand-built, or should the project use an existing search library/engine (Elasticsearch, Lunr.js, FlexSearch)?

**Options Considered:**
- Elasticsearch (full production-grade distributed search engine)
- Lunr.js (lightweight, in-browser/Node full-text search library)
- FlexSearch (high-performance JS full-text search library)
- Hand-built inverted index (MongoDB-backed, custom TF-IDF/BM25 implementation)

**Chosen Option:** Hand-built inverted index for the **learning path** (this project, Phases 1–2); Elasticsearch documented as the **production path** alternative.

**Reason:** The entire point of this project (per `PRD.md` Goal G4/E1) is to demonstrate genuine understanding of IR fundamentals. Using Elasticsearch out of the box would make the project faster to build but would turn it into a thin CRUD wrapper — exactly the "wrapper trap" this project is designed to avoid. Hand-building the index, TF-IDF, and BM25 scoring means every algorithmic decision is something the developer can explain in depth in an interview.

**Trade-offs:** A hand-built index will not match Elasticsearch's performance, scalability, or feature completeness (no built-in distributed sharding, no built-in fuzzy matching, etc.). This is an explicit, accepted trade-off for a learning-focused student project.

**Future Considerations:** Document a "if I were to productionize this" section in `INDEXING.md` explaining exactly how/why Elasticsearch would replace the hand-built index at real scale — this demonstrates awareness of both paths, which is itself a strong interview signal.

---

## 7. Non-Functional Architecture Considerations

| Concern | Phase 1–2 Approach | Future (documented, not built) |
|---|---|---|
| Scalability | Single-node MongoDB, single Node.js process | Horizontal scaling via MongoDB sharding, multiple crawler workers via queue |
| Fault tolerance | Per-URL error isolation in crawler; retries with backoff | Circuit breakers between services, dead-letter queues |
| Observability | Structured logs via Winston; basic crawl success/failure counts | Centralized logging (ELK stack), metrics dashboards (Prometheus/Grafana) |
| Security | Input sanitization on Search API; MongoDB query parameterization | Rate limiting on public API, auth for admin/crawl-trigger endpoints |

---

## Recommended Libraries

| Library | Purpose |
|---|---|
| `axios`, `cheerio` | Crawling (Decision #1) |
| `natural` | Tokenization/stemming (Node.js NLP) |
| `bullmq` + `ioredis` | Job queue decoupling crawler and indexer |
| `express` | Search API |
| `mongoose` | MongoDB ODM |
| `winston` | Structured logging |
| `sentence-transformers`, `faiss-cpu` (Python) | Phase 4+ embeddings/vector search |

## Recommended Tools

| Tool | Purpose |
|---|---|
| Docker + Docker Compose | Local multi-service orchestration |
| MongoDB Compass | Inspecting `raw_pages`, `documents`, `inverted_index` collections |
| Redis (via Docker) | BullMQ backing store |
| Postman | Manual Search API testing |

## Recommended Folder Structure

```
developer-knowledge-search-engine/
├── docs/
│   ├── PRD.md
│   ├── ROADMAP.md
│   └── SYSTEM_ARCHITECTURE.md
├── services/
│   ├── crawler/
│   ├── text-processor/
│   ├── indexer/
│   ├── ranking/
│   ├── search-api/
│   └── embedding-service/        # Phase 4+, Python
├── frontend/
├── infra/
│   ├── docker-compose.yml
│   └── nginx/
└── README.md
```

## Best Practices

- Keep module boundaries clean in the Phase 1–2 modular monolith so splitting into real services later doesn't require a rewrite.
- Every architectural decision that trades off "impressive-sounding" for "actually works and I understand it" should be documented — that reasoning is itself interview gold.
- Diagram before you code — the ASCII diagrams in this doc should be updated whenever the real implementation diverges from them.

## Common Mistakes

- Over-engineering Phase 1 with premature microservices/Kubernetes when a modular monolith would demonstrate the same fundamentals with far less operational overhead.
- Under-documenting the "why" behind architecture choices, leaving only the "what" — interviewers probe the "why."
- Letting the architecture diagram go stale as the real implementation evolves.

## Learning Resources

- "Designing Data-Intensive Applications" — Martin Kleppmann — foundational for the data flow, storage, and scalability reasoning in this document.
- High Scalability blog (highscalability.com) — real-world architecture case studies useful for the "Future Considerations" sections.
- Elasticsearch's own architecture documentation — useful for the "build vs buy" comparison in Decision #4.

## Future Improvements

- Introduce distributed crawling across multiple worker nodes once single-node throughput is a proven bottleneck.
- Introduce a proper API gateway once more than one client (web frontend, future mobile, future AI assistant) consumes the Search API.
- Revisit gRPC for Node.js ↔ Python communication if latency becomes a measured issue.

## Interview Questions

1. "Walk me through what happens, system-wide, from the moment a user types a query to when results appear."
2. "Why is this a modular monolith rather than microservices, and when would you actually split it?"
3. "How would this architecture change if you needed to support 100x the current document volume?"
4. "Why did you choose REST over gRPC for the Node.js ↔ Python communication, and what would change your mind?"
5. "What single point of failure exists in this architecture today, and how would you address it?"
6. "Explain the trade-off you made by hand-building the inverted index instead of using Elasticsearch."
