# Product Requirements Document (PRD)
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Owner:** You (Solo Developer / Student Engineer)
**Last Updated:** 2026-07-20
**Document Type:** Product Requirements Document

---

## 1. Problem Statement

Developers searching for technical information on general-purpose search engines (Google, Bing) face a recurring problem: **signal-to-noise ratio is low.**

A query like `"how to use useEffect cleanup function"` returns a mix of:

- Outdated tutorials (React 15-era content ranked highly due to backlinks/age)
- Content-farm blogs optimized for SEO rather than accuracy
- Paywalled or ad-heavy pages
- Duplicate/rehashed content with no added value
- Official documentation buried below page 1 or 2

Developers have learned to manually append `site:developer.mozilla.org` or `site:stackoverflow.com` to their queries — an implicit admission that **general search is not optimized for developer information needs.**

There is no lightweight, open, vertical search engine that:

1. Indexes **only** pre-vetted, trusted technical sources (official docs, recognized engineering blogs, reputable educational platforms).
2. Ranks results using **relevance signals meaningful to technical content** (source authority, freshness, content depth) rather than generic web-ranking signals (backlinks, ad revenue, click-through-optimized headlines).
3. Is transparent and inspectable — the ranking logic isn't a black box.

### Why This Matters (Beyond the Product)

This problem is also an excellent vehicle to demonstrate applied **Information Retrieval** and **Systems Design** — two areas heavily tested at product-based companies but rarely demonstrated in typical student portfolios (which skew toward CRUD apps).

---

## 2. Vision

> **"A search engine that trusts nothing except pre-vetted, high-quality developer resources — searching less of the internet, but returning more of what matters."**

Long-term, this evolves from a classical inverted-index search engine into a semantic, RAG-powered developer assistant — but every phase must stand on its own as a working, demonstrable system.

---

## 3. Goals

### 3.1 Product Goals

| # | Goal | Description |
|---|------|-------------|
| G1 | Curated Index | Crawl and index a fixed, curated whitelist of trusted technical domains. |
| G2 | Fast Retrieval | Return search results in under 300ms for indexed queries at the dataset scale used in this project (thousands–tens of thousands of documents). |
| G3 | Relevant Ranking | Rank results using IR-standard scoring (TF-IDF → BM25) plus custom signals (source trust weight, freshness). |
| G4 | Explainable System | Every architectural and algorithmic decision is documented, justified, and defensible in an interview setting. |
| G5 | Progressive Sophistication | Architecture must support evolving from classical search → semantic search → RAG without a full rewrite. |

### 3.2 Engineering Goals (Personal/Career)

| # | Goal |
|---|------|
| E1 | Demonstrate mastery of core CS fundamentals: data structures, algorithms, IR theory. |
| E2 | Build a portfolio piece defensible in system-design interviews at product companies. |
| E3 | Apply concepts from Information Storage & Retrieval coursework to a real system. |
| E4 | Produce professional, open-source-quality engineering documentation. |

---

## 4. Non-Goals (Explicitly Out of Scope for Phase 1–2)

Being explicit about non-goals is itself a signal of engineering maturity — it shows scope discipline.

| Non-Goal | Reason |
|---|---|
| Crawling the entire open web | This is a *vertical* search engine by design, not a general-purpose one. |
| Real-time indexing (sub-second freshness) | Not required for developer documentation, which changes infrequently. Batch/incremental recrawling is sufficient. |
| Multi-language support (non-English content) | Adds significant NLP complexity (stemming, tokenization differ per language) without proportional resume value at this stage. |
| User accounts / personalization in Phase 1 | Personalization is a Phase 3+ (Recommendation Engine) concern. |
| Mobile native apps | Web frontend only. |
| Handling adversarial/malicious crawl targets (SEO spam, honeypots) | Out of scope since the crawl targets are a fixed, manually curated whitelist, not the open web. |
| Enterprise-grade horizontal scaling (sharded clusters, distributed crawling across nodes) | Documented as a "Future Considerations" concept, not implemented, given solo-developer/student project constraints. |

---

## 5. User Personas

### Persona 1 — "Aditi, the Junior Developer"
- 2 years into her career, works primarily in JavaScript/React.
- Frequently searches for API usage patterns, hooks behavior, error message explanations.
- Pain point: wades through outdated Medium posts before finding the official React docs.
- Wants: fast, trustworthy answers without ad clutter or SEO spam.

### Persona 2 — "Rahul, the Computer Science Student"
- Preparing for placements, learning multiple technologies (Docker, Kubernetes, Spring) simultaneously.
- Pain point: general search results assume prior context he doesn't have yet; can't distinguish authoritative sources from low-quality tutorial sites.
- Wants: results weighted toward official documentation and well-known educational platforms (GeeksForGeeks, freeCodeCamp).

### Persona 3 — "Meera, the Backend Engineer at a Product Company"
- Senior engineer debugging a production issue involving Redis and Node.js.
- Pain point: needs precise, current technical detail — not beginner tutorials.
- Wants: source-weighted ranking that favors official docs and engineering blogs (Netflix, Uber, Stripe engineering blogs) over generic content.

---

## 6. Functional Requirements

Functional requirements are grouped by system component. Each is tagged with priority: **P0** (must-have for Phase 1), **P1** (Phase 2), **P2** (later phases).

### 6.1 Crawler

| ID | Requirement | Priority |
|---|---|---|
| FR-1.1 | System shall crawl a configurable whitelist of seed domains/URLs. | P0 |
| FR-1.2 | System shall respect `robots.txt` directives for each domain. | P0 |
| FR-1.3 | System shall deduplicate URLs before enqueueing (avoid re-crawling identical pages). | P0 |
| FR-1.4 | System shall support incremental recrawling based on a configurable schedule per domain. | P1 |
| FR-1.5 | System shall handle crawl failures with retry + exponential backoff. | P0 |
| FR-1.6 | System shall rate-limit requests per domain to avoid overloading target servers. | P0 |

### 6.2 Text Processing

| ID | Requirement | Priority |
|---|---|---|
| FR-2.1 | System shall extract clean text content from raw HTML (stripping nav, ads, footers). | P0 |
| FR-2.2 | System shall tokenize extracted text. | P0 |
| FR-2.3 | System shall remove stop words. | P0 |
| FR-2.4 | System shall apply stemming to normalize word forms. | P0 |
| FR-2.5 | System shall support basic spell correction on user queries. | P1 |

### 6.3 Indexing

| ID | Requirement | Priority |
|---|---|---|
| FR-3.1 | System shall build and maintain an inverted index mapping terms → documents. | P0 |
| FR-3.2 | System shall store positional information to support phrase queries. | P1 |
| FR-3.3 | System shall support incremental index updates without full rebuild. | P1 |
| FR-3.4 | System shall support document deletion from the index. | P1 |

### 6.4 Ranking

| ID | Requirement | Priority |
|---|---|---|
| FR-4.1 | System shall rank results using TF-IDF as a baseline scoring function. | P0 |
| FR-4.2 | System shall upgrade ranking to BM25. | P1 |
| FR-4.3 | System shall apply a source authority weight (official docs > engineering blogs > tutorial sites). | P1 |
| FR-4.4 | System shall factor in content freshness as a ranking signal. | P1 |

### 6.5 Search API

| ID | Requirement | Priority |
|---|---|---|
| FR-5.1 | System shall expose a REST endpoint for search queries. | P0 |
| FR-5.2 | System shall support pagination of results. | P0 |
| FR-5.3 | System shall support filtering by source type (docs / blog / tutorial). | P1 |
| FR-5.4 | System shall log search queries for future ranking evaluation. | P1 |

### 6.6 Frontend

| ID | Requirement | Priority |
|---|---|---|
| FR-6.1 | System shall provide a Google-like search interface. | P0 |
| FR-6.2 | System shall support autocomplete/query suggestions. | P1 |
| FR-6.3 | System shall support dark mode. | P1 |
| FR-6.4 | System shall support infinite scroll or paginated result browsing. | P1 |

---

## 7. Non-Functional Requirements

| Category | Requirement |
|---|---|
| **Performance** | Search queries return in <300ms at project-scale data volume (P0). |
| **Scalability** | Architecture should be documented to explain a path to horizontal scaling, even if not implemented (P1). |
| **Reliability** | Crawler failures on individual pages must not crash the crawl job; isolate failures per URL (P0). |
| **Maintainability** | Codebase must follow clean architecture principles: clear separation between crawler, indexer, ranking, and API layers (P0). |
| **Observability** | All services must produce structured logs; crawler must report success/failure metrics per domain (P1). |
| **Security** | Search API must sanitize inputs to prevent injection attacks (NoSQL injection via MongoDB queries) (P0). |
| **Ethical Crawling** | Crawler must never bypass `robots.txt`, must identify itself via a proper User-Agent string, and must rate-limit aggressively to avoid burdening target servers (P0). |
| **Portability** | Entire system must be runnable locally via Docker Compose with a single command (P1). |

---

## 8. Success Metrics

Since this is a student/portfolio project rather than a live commercial product, success metrics are split into **technical metrics** and **career/portfolio metrics**.

### 8.1 Technical Metrics

| Metric | Target | Why It Matters |
|---|---|---|
| Precision@10 | Manually evaluate top 10 results for 20 sample queries; target ≥70% judged relevant | Demonstrates ranking quality, a real IR evaluation practice |
| Crawl success rate | ≥95% of whitelisted seed pages successfully crawled without unhandled errors | Demonstrates crawler robustness |
| Query latency (p95) | <300ms | Demonstrates indexing/retrieval efficiency |
| Index size handled | ≥10,000 documents | Demonstrates the system isn't a toy-scale demo |

### 8.2 Portfolio/Career Metrics

| Metric | Target |
|---|---|
| GitHub repo completeness | README, architecture docs, working demo link/video |
| Interview defensibility | Can explain every component's trade-offs without notes |
| Depth over breadth | Phase 1–2 fully working > all 6 phases half-built |

---

## 9. Risks

| Risk | Impact | Likelihood | Mitigation |
|---|---|---|---|
| **Scope creep** — attempting all 6 phases before Phase 1 is solid | High | High | Enforce strict phase-gating; Phase 2 does not start until Phase 1 has a working demo. |
| **"Wrapper trap"** — relying entirely on libraries (Elasticsearch, Lunr.js) without understanding underlying IR mechanics | High | Medium | Hand-build the inverted index and scoring function for the learning path; document library-based alternative separately for the "production path." |
| **Crawl target sites blocking/rate-limiting the crawler** | Medium | Medium | Respect robots.txt, use conservative rate limits, add User-Agent identification, build retry/backoff logic. |
| **Legal/ToS concerns crawling certain sites** | Medium | Low | Restrict to sites with permissive robots.txt; avoid crawling behind authentication; do not redistribute full content, only index metadata/snippets. |
| **Solo development timeline slipping** | Medium | High | Roadmap includes explicit time-boxed milestones (see ROADMAP.md). |
| **Ranking quality is hard to self-evaluate objectively** | Medium | Medium | Use manual relevance judgments (Precision@K) on a fixed query set; document methodology transparently. |

---

## 10. Milestones

High-level milestones; full breakdown lives in `ROADMAP.md`.

| Milestone | Description | Target Outcome |
|---|---|---|
| M1 | PRD, Roadmap, Architecture finalized | Documentation foundation complete |
| M2 | Crawler MVP | Successfully crawls and stores raw content from ≥5 whitelisted domains |
| M3 | Text Processing Pipeline | Clean, tokenized, stemmed text ready for indexing |
| M4 | Inverted Index (hand-built) | Functional inverted index supporting boolean + TF-IDF queries |
| M5 | Search API + Basic Frontend | End-to-end working search engine (Phase 1 complete) |
| M6 | BM25 + Source Weighting | Improved ranking (Phase 2 complete) |
| M7 | Deployment | Publicly accessible demo via Docker/AWS |
| M8+ | Recommendation → Semantic Search → RAG → AI Assistant | Phases 3–6, pursued incrementally |

---

## Recommended Libraries

These are referenced at the PRD level for planning purposes; detailed justification lives in `TECH_STACK.md` and component-specific docs.

| Library | Purpose |
|---|---|
| `axios` | HTTP client for crawling |
| `cheerio` | Server-side HTML parsing |
| `natural` | Node.js NLP toolkit (tokenization, stemming) |
| `express` | REST API framework |
| `mongoose` | MongoDB ODM |
| `bull` / `bullmq` | Job queue for crawl scheduling |
| `winston` | Structured logging |

## Recommended Tools

| Tool | Purpose |
|---|---|
| Postman / Insomnia | API testing during development |
| MongoDB Compass | Visual inspection of collections/indexes |
| Docker Desktop | Local containerized development |
| GitHub Projects | Roadmap/task tracking, itself a resume signal |

## Recommended Folder Structure

```
developer-knowledge-search-engine/
├── docs/                     # All markdown documentation (this file, roadmap, etc.)
├── crawler/                  # Crawling service
├── indexer/                  # Text processing + inverted index construction
├── ranking/                  # Scoring algorithms (TF-IDF, BM25)
├── search-api/                # Express REST API
├── frontend/                  # React application
├── shared/                    # Shared types/utilities across services
├── infra/                     # Docker, deployment configs
└── README.md
```

## Best Practices

- Keep the PRD as a living document — update it as scope decisions change, don't let code and docs drift apart.
- Every non-goal should have a one-line justification; undocumented scope cuts look like oversights, documented ones look like decisions.
- Write success metrics you can actually measure with the tools you have (manual Precision@K, not infrastructure you don't have access to).

## Common Mistakes

- Writing a PRD once and never revisiting it as the project evolves.
- Vague functional requirements ("search should be fast") instead of measurable ones ("<300ms p95 latency").
- Treating non-functional requirements (security, observability) as optional — these are exactly what separates a portfolio project from a production-minded one in interviews.
- Listing every possible feature as P0 — undermines the credibility of prioritization.

## Learning Resources

- *Introduction to Information Retrieval* — Manning, Raghavan, Schütze (free online, Stanford) — canonical IR textbook, directly relevant to Indexing/Ranking docs.
- Google's "How Search Works" — for high-level mental models of production search systems.
- "Writing a PRD" resources from product management courses (e.g., Reforge, Product School blog) — useful even for a solo engineering project, since PMs at product companies will expect this fluency.

## Future Improvements

- Formal A/B testing framework for ranking changes (Phase 3+).
- Multi-language support.
- User feedback loop (thumbs up/down on results) to inform future ranking/ML signals.
- Personalized ranking based on search history (ties into Recommendation Engine phase).

## Interview Questions

1. "Walk me through why you chose a vertical search engine instead of a general one."
2. "How did you define and measure 'search quality' without a live user base?"
3. "What would you cut if you had half the time to build this?"
4. "How would this system need to change to support 10x the number of indexed documents?"
5. "What's the difference between your non-functional requirements and functional requirements, and why do both matter?"
6. "How did you decide what NOT to build (non-goals), and why does that matter to an engineering team?"
