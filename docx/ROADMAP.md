# Project Roadmap

## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `PRD.md`, `SYSTEM_ARCHITECTURE.md`

---

## How to Read This Roadmap

Each phase below is **gated** — do not begin a phase until the previous one has a working, demonstrable outcome. This is intentional: a half-finished Phase 4 is worth less on a resume than a fully working Phase 1. Durations are **estimates for a solo student developer working part-time** (evenings/weekends alongside coursework), not full-time engineering estimates.

```
Phase 1 ──▶ Phase 2 ──▶ Phase 3 ──▶ Phase 4 ──▶ Phase 5 ──▶ Phase 6
Classical    Better       Recomm-     Semantic    RAG         AI
Search       Ranking      endation    Search                  Assistant
Engine                    Engine
   │            │             │            │           │          │
   ▼            ▼             ▼            ▼           ▼          ▼
 MVP demo   Improved      Personalized  Vector      Doc-grounded  Full
 works      relevance     suggestions   search      answers       assistant
```

---

## Phase 0 — Foundation & Documentation

**Duration:** 1–2 weeks

### Objectives

- Establish clear scope, architecture, and engineering decisions before writing implementation code.
- Set up the repository, tooling, and project management structure.

### Features / Deliverables

- `PRD.md`, `ROADMAP.md`, `SYSTEM_ARCHITECTURE.md`, `TECH_STACK.md` completed.
- GitHub repository initialized with folder structure, README, and GitHub Projects board.
- Local dev environment (Node version, MongoDB local/Atlas) working.

### Learning Outcomes

- Practicing writing production-grade engineering documentation (PRD, architecture docs) — a skill most student projects skip entirely.
- Scoping discipline: defining non-goals explicitly.

### Interview Topics Covered

- "How do you approach a project before writing code?"
- Requirements gathering, scoping, documentation practices.

---

## Phase 1 — Classical Search Engine (Core MVP)

**Duration:** 4–6 weeks (the most important phase — do not rush this)

### Objectives

Build a fully working, end-to-end search engine over a small curated set of trusted domains, using **hand-built** core IR components (not library wrappers) for learning value.

### Features

| Feature                   | Description                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Crawler MVP               | Crawls ~5–10 whitelisted domains, respects robots.txt, stores raw HTML/text in MongoDB |
| Text Processing Pipeline  | HTML cleaning → tokenization → stop word removal → stemming                            |
| Hand-built Inverted Index | Term → posting list mapping, supports boolean AND/OR queries                           |
| Baseline Ranking          | TF-IDF scoring                                                                         |
| Search REST API           | Express endpoint(s) for query → ranked results, with pagination                        |
| Basic Frontend            | Single search box + results list (no autocomplete yet)                                 |

### Deliverables

- A working local demo: type a query, get ranked results from indexed developer documentation.
- `CRAWLER.md`, `TEXT_PROCESSING.md`, `INDEXING.md`, `RANKING.md` (TF-IDF section), `DATABASE.md`, `SEARCH_API.md` documentation completed alongside implementation.

### Learning Outcomes

- Real understanding of how inverted indexes work (not just "Elasticsearch does it for you").
- TF-IDF mathematics and implementation.
- Web crawling fundamentals: queues, deduplication, robots.txt parsing.
- NLP preprocessing pipeline basics.

### Interview Topics Covered

- Data structures: hash maps, posting lists.
- String processing, tokenization.
- Basic information retrieval theory (TF, IDF).
- REST API design.
- Web scraping ethics and mechanics.

---

## Phase 2 — Better Ranking

**Duration:** 2–3 weeks  
**Status:** ✅ **COMPLETE** (2026-08-14)

### Objectives

Upgrade the naive TF-IDF ranking to a more sophisticated, production-realistic scoring model, and introduce source-quality signals specific to this vertical search domain.

### Features Implemented

| Feature                    | Status | File                              |
| -------------------------- | ------ | --------------------------------- |
| BM25 Ranking               | ✅     | `src/ranking/bm25.js`             |
| Source Authority Weighting | ✅     | `src/ranking/sourceAuthority.js`  |
| Freshness Signal           | ✅     | `src/ranking/freshness.js`        |
| Combined Scorer            | ✅     | `src/ranking/combinedScorer.js`   |
| Evaluation Framework       | ✅     | `src/ranking/evaluation.js`       |
| Phrase Query Support       | ✅     | (Reuses Phase 1 positional index) |

### Deliverables

- ✅ `RANKING.md` completed with full BM25 explanation and comparison against TF-IDF
- ✅ `src/ranking/bm25.js` — Industry-standard BM25 scorer with tunable k1/b parameters
- ✅ `src/ranking/sourceAuthority.js` — Authority tier weighting (official_docs > blogs > tutorials)
- ✅ `src/ranking/freshness.js` — Time-decay freshness signal with configurable half-life
- ✅ `src/ranking/combinedScorer.js` — Orchestrates all signals with independent toggles
- ✅ `src/ranking/evaluation.js` — Metrics (Precision@K, Recall@K, MRR, nDCG)
- ✅ `scripts/testPhase2.js` — Comprehensive test of all Phase 2 components
- ✅ `scripts/compareRankingStrategies.js` — TF-IDF vs BM25 vs Combined side-by-side
- ✅ `docx/PHASE2_SUMMARY.md` — Complete implementation summary
- ✅ `docx/PHASE2_IMPLEMENTATION_GUIDE.md` — Usage guide and API reference

### Test Results Summary

- **BM25 vs TF-IDF:** 37x score improvement on relevant documents (e.g., "array methods" query)
- **Authority weighting:** Official docs rank 2.5x higher than generic content
- **Freshness:** Recently crawled content boosted up to 1.3x
- **Combined scorer:** All signals working in orchestration with independent control

### Learning Outcomes Achieved

- ✅ BM25 algorithm — implementation and mathematics
- ✅ Tuning parameters (k1, b) and their effects on ranking
- ✅ Multi-signal ranking / weighted scoring design patterns
- ✅ Evaluation metrics (Precision@K, Recall@K, MRR, nDCG)
- ✅ A/B testing methodology and result interpretation

### Interview Topics Covered

- ✅ BM25 vs TF-IDF trade-offs and why BM25 is industry default
- ✅ How to design and tune custom ranking signals
- ✅ Search quality evaluation without live user data (offline evaluation)
- ✅ Multi-signal scoring functions and signal weighting strategies
- ✅ Parameter tuning and sensitivity analysis

### Integration Notes

- **No breaking changes** — Phase 1 code remains intact
- **Backward compatible** — TF-IDF available as fallback scorer
- **A/B testable** — Easy to run all three strategies side-by-side
- **Modular** — Each signal (authority, freshness) can be toggled independently

---

## Phase 3 — Recommendation Engine

**Duration:** 3–4 weeks  
**Status:** ⏳ Ready to start

### Objectives

Introduce lightweight personalization: "related searches," "you might also want," and query-based recommendations — without requiring full user account infrastructure.

### Features

| Feature                   | Description                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------ |
| Search History Logging    | Store anonymized/session-based query logs                                            |
| Related Query Suggestions | Co-occurrence-based or simple collaborative filtering on logged queries              |
| "Related Documents"       | Content-similarity-based recommendations (e.g., cosine similarity on TF-IDF vectors) |

### Deliverables

- Recommendation module integrated into search results UI ("related searches," "related docs").
- Documentation section (can extend `RANKING.md` or a new `RECOMMENDATIONS.md`).

### Learning Outcomes

- Basic recommendation system concepts: collaborative filtering vs content-based filtering.
- Working with vector similarity before introducing true embeddings (bridges to Phase 4).

### Interview Topics Covered

- Recommendation systems fundamentals.
- Cold-start problem, and how this project's approach handles (or doesn't handle) it.

---

## Phase 4 — Semantic Search

**Duration:** 4–5 weeks  
**Status:** ⏳ Planned after Phase 3

### Objectives

Move beyond keyword matching to meaning-based retrieval using embeddings, enabling queries like "how do I stop a component from re-rendering" to match documents that don't contain those exact words.

### Features

| Feature                     | Description                                                                           |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Embedding Generation        | Use Sentence Transformers (Python) to embed indexed documents                         |
| Vector Database Integration | Store/query embeddings via FAISS or ChromaDB                                          |
| Hybrid Search               | Combine keyword (BM25) + semantic (vector) scores                                     |
| Python Microservice         | New service boundary — Node.js backend calls a Python embedding/vector-search service |

### Deliverables

- `AI_EXTENSION.md` (semantic search sections).
- Working hybrid search demo comparing keyword-only vs hybrid results side-by-side.

### Learning Outcomes

- Embeddings and vector similarity search — core to modern AI-infused systems.
- Polyglot microservice architecture (Node.js + Python communicating over REST/gRPC).
- Hybrid retrieval system design — a frequently asked system-design topic in 2025–2026 interviews.

### Interview Topics Covered

- Embeddings, vector databases, ANN search (FAISS).
- How do you combine lexical and semantic signals?
- Microservice boundaries and inter-service communication.

---

## Phase 5 — Retrieval Augmented Generation (RAG)

**Duration:** 3–4 weeks

### Objectives

Use the semantic search layer as a retrieval backend for an LLM-powered question-answering feature: "ask a question, get a synthesized answer with citations to the source documentation."

### Features

| Feature           | Description                                                                               |
| ----------------- | ----------------------------------------------------------------------------------------- |
| RAG Pipeline      | Query → retrieve top-K relevant chunks → construct prompt → LLM generates grounded answer |
| Citation Tracking | Answers reference the specific source document(s) used                                    |
| Chunking Strategy | Documents split into retrieval-friendly chunks (with overlap)                             |

### Deliverables

- `AI_EXTENSION.md` (RAG section).
- Working demo: ask a natural-language question, receive an answer grounded in indexed docs with citations.

### Learning Outcomes

- RAG architecture — one of the most in-demand applied-AI skills as of 2026.
- Prompt construction, context window management, chunking strategy trade-offs.
- Hallucination mitigation via grounding/citations.

### Interview Topics Covered

- "Explain how RAG works and why it reduces hallucination."
- Chunking strategy trade-offs (size, overlap).
- Cost/latency trade-offs of LLM-backed features.

---

## Phase 6 — AI Assistant

**Duration:** Ongoing / open-ended

### Objectives

Combine RAG, semantic search, and recommendations into a conversational assistant experience — the "capstone" of the long-term vision.

### Features

| Feature                  | Description                                                           |
| ------------------------ | --------------------------------------------------------------------- |
| Conversational Interface | Multi-turn Q&A with context retention                                 |
| Tool Use                 | Assistant can trigger searches, filter by source, summarize documents |
| Summarization            | Long documents summarized on demand                                   |

### Deliverables

- Fully integrated AI assistant UI within the frontend.
- Final `AI_EXTENSION.md` sections completed.

### Learning Outcomes

- Conversational AI system design, multi-turn context management.
- End-to-end applied AI product thinking.

### Interview Topics Covered

- "Tell me about an AI feature you built end-to-end."
- Applied LLM system design trade-offs (cost, latency, reliability).

---

## Roadmap Summary Table

| Phase | Focus                   | Duration | Resume Priority                    |
| ----- | ----------------------- | -------- | ---------------------------------- |
| 0     | Documentation & Setup   | 1–2 wks  | Medium                             |
| 1     | Classical Search Engine | 4–6 wks  | **Critical — do not skip or rush** |
| 2     | Better Ranking (BM25)   | 2–3 wks  | **Critical**                       |
| 3     | Recommendation Engine   | 3–4 wks  | High                               |
| 4     | Semantic Search         | 4–5 wks  | High (strong 2026 relevance)       |
| 5     | RAG                     | 3–4 wks  | High (strong 2026 relevance)       |
| 6     | AI Assistant            | Ongoing  | Nice-to-have capstone              |

**Total estimated timeline (Phases 0–5, realistically):** ~4–6 months part-time. This aligns well with placement/internship preparation timelines — Phases 1–2 alone (roughly 2 months) already produce a strong, complete, demo-able resume project.

---

## Recommended Libraries

Summarized here; full detail in `TECH_STACK.md` and per-phase docs.

| Phase | Key Libraries                                                |
| ----- | ------------------------------------------------------------ |
| 1     | `axios`, `cheerio`, `natural`, `express`, `mongoose`         |
| 2     | Custom BM25 implementation (JS)                              |
| 3     | Custom cosine-similarity utilities, or `ml-distance`         |
| 4     | `sentence-transformers` (Python), `faiss-cpu` / ChromaDB     |
| 5     | LangChain or direct OpenAI/Gemini SDK calls                  |
| 6     | Same as Phase 5, extended with conversation state management |

## Recommended Tools

| Tool            | Purpose                                                                        |
| --------------- | ------------------------------------------------------------------------------ |
| GitHub Projects | Track phase-by-phase progress publicly (also a resume signal)                  |
| Postman         | API testing per phase                                                          |
| Docker Compose  | Local multi-service orchestration from Phase 4 onward (Node + Python services) |

## Recommended Folder Structure

```
developer-knowledge-search-engine/
├── docs/
│   ├── PRD.md
│   ├── ROADMAP.md
│   ├── SYSTEM_ARCHITECTURE.md
│   └── ...
├── phase-1-classical-search/
├── phase-2-ranking/
├── phase-3-recommendations/
├── phase-4-semantic-search/
├── phase-5-rag/
├── phase-6-ai-assistant/
└── README.md
```

## Best Practices

- Gate phases strictly — resist the urge to start Phase 4 because embeddings are more exciting than finishing Phase 1's crawler retry logic.
- Commit and tag each phase completion in git (`v1-phase1-complete`) — gives you a clean narrative for interviews ("here's my Phase 1 commit, here's what I improved in Phase 2").
- Re-evaluate duration estimates every phase — they're estimates, not commitments; update the roadmap doc as you learn your real pace.

## Common Mistakes

- Jumping straight to the "AI phases" because they're trendier, skipping the IR fundamentals that actually differentiate this project.
- Not timeboxing phases — open-ended student projects tend to expand indefinitely.
- Treating the roadmap as fixed instead of a living document you revisit.

## Learning Resources

- Stanford CS276 (Information Retrieval and Web Search) — lecture notes/slides, freely available, map closely to Phases 1–2.
- Pinecone's vector database learning center (conceptual embeddings/ANN content) — relevant to Phase 4.
- LangChain / LlamaIndex documentation — relevant to Phase 5 RAG implementation.

## Future Improvements

- Introduce automated evaluation (not just manual Precision@K) once query log volume is sufficient.
- Explore distributed crawling once single-node crawler throughput is a proven bottleneck.
- Explore learning-to-rank (ML-based ranking) as a Phase 7, once enough click/query data exists.

## Interview Questions

1. "Why did you sequence the phases this way? What would happen if you built RAG before you had a working index?"
2. "Which phase took longer than expected, and what did you learn from that?"
3. "If you had to demo this project in 5 minutes, which phase would you show and why?"
4. "How do Phase 4's vector search and Phase 1's inverted index coexist in the final system?"
5. "What's your plan if a phase turns out to be much harder than estimated?"
