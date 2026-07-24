# Database Design
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `INDEXING.md`, `RANKING.md`, `SEARCH_API.md`, `TECH_STACK.md`

---

## 1. Design Philosophy

This project uses MongoDB as flexible storage underneath **application-level IR logic** (the inverted index, TF-IDF/BM25 scoring) — not as a search engine itself. This distinction is the single most important thing to keep straight when designing schemas here: MongoDB's job is to durably and efficiently store the data structures our own code reasons about, not to do the reasoning for us (see `SYSTEM_ARCHITECTURE.md` Decision #4).

---

## 2. Collections Overview

```
┌────────────────┐      ┌────────────────┐      ┌──────────────────┐
│   raw_pages      │      │   documents      │      │  inverted_index    │
│  (crawler output)│─────▶│ (processed docs) │◀─────│ (term → postings)  │
└────────────────┘      └────────────────┘      └──────────────────┘
                                  │
                                  ▼
                         ┌────────────────┐
                         │  search_logs      │
                         │ (query history)   │
                         └────────────────┘
```

---

## 3. Schema Definitions

### 3.1 `raw_pages`

Stores the crawler's raw output, before any text processing — kept separate from `documents` so that changes to cleaning/tokenization logic can be replayed without re-crawling (`CRAWLER.md` §2.6).

```js
{
  _id: ObjectId,
  url: String,                  // canonical, normalized URL
  domain: String,                // e.g., "developer.mozilla.org"
  sourceType: String,             // "official_docs" | "engineering_blog" | "educational"
  rawHtml: String,                 // full fetched HTML
  httpStatus: Number,
  lastModifiedHeader: String,       // for conditional recrawl (CRAWLER.md §2.5)
  etag: String,
  contentHash: String,              // for content-level dedup (CRAWLER.md §2.4)
  crawledAt: Date,
  crawlAttempts: Number,
  lastCrawlError: String            // null if last crawl succeeded
}
```

**Indexes:**
- `{ url: 1 }` — unique index (primary dedup mechanism)
- `{ domain: 1, crawledAt: -1 }` — for per-domain recrawl scheduling queries

### 3.2 `documents`

The processed, indexed representation of a page — what's actually returned in search results and referenced by the inverted index.

```js
{
  _id: ObjectId,
  rawPageId: ObjectId,             // reference to raw_pages
  url: String,
  title: String,
  snippet: String,                  // short excerpt for search result display
  cleanedText: String,                // full cleaned text (post HTML-extraction, pre-tokenization)
  sourceType: String,                  // "official_docs" | "engineering_blog" | "educational"
  domain: String,
  terms: [String],                      // bookkeeping: every unique stemmed term this doc contributed
                                          // (needed for efficient index update/delete — see INDEXING.md §8)
  documentLength: Number,                // total token count, used in BM25 (RANKING.md §5)
  lastUpdatedAt: Date,                    // used for freshness scoring (RANKING.md §6.2)
  indexedAt: Date
}
```

**Indexes:**
- `{ url: 1 }` — unique
- `{ sourceType: 1 }` — supports filtering by source type (`PRD.md` FR-5.3)
- `{ domain: 1 }`

### 3.3 `inverted_index`

The core IR data structure, as detailed in `INDEXING.md`.

```js
{
  _id: String,                    // the stemmed term itself, e.g., "hook"
  documentFrequency: Number,
  postings: [
    {
      docId: ObjectId,             // references documents._id
      termFreq: Number,
      positions: [Number]
    }
  ]
}
```

**Index:** `_id` is automatically indexed by MongoDB (native primary key behavior) — this is what gives O(1)-equivalent term lookup (`INDEXING.md` §7).

**Design note — why an array of subdocuments instead of a separate `postings` collection:** At this project's scale, embedding postings as a subdocument array keeps term lookup to a single query (no join/lookup needed). MongoDB's 16MB document size limit is a real constraint worth acknowledging — a term appearing in tens of thousands of documents could theoretically approach this limit. Documented as a known scaling boundary (see Future Improvements) rather than a silent risk.

### 3.4 `search_logs`

Supports Phase 2+ evaluation (`RANKING.md` §8) and Phase 3 recommendations (`ROADMAP.md`).

```js
{
  _id: ObjectId,
  query: String,                  // raw user query, as typed
  processedTerms: [String],         // after text pipeline
  resultCount: Number,
  topResultIds: [ObjectId],
  timestamp: Date,
  sessionId: String                // anonymous session identifier, no user accounts (PRD.md non-goals)
}
```

**Index:** `{ timestamp: -1 }` for recency-based queries; `{ query: 1 }` for Phase 3 co-occurrence-based recommendation queries.

---

## 4. Relationships Summary

| From | To | Relationship |
|---|---|---|
| `documents.rawPageId` | `raw_pages._id` | One-to-one (each processed doc traces back to exactly one raw crawl) |
| `inverted_index.postings[].docId` | `documents._id` | Many-to-many (a term appears in many docs; a doc contains many terms) |
| `documents.terms[]` | `inverted_index._id` | Reverse-lookup bookkeeping (enables efficient deletion, `INDEXING.md` §8.3) |
| `search_logs.topResultIds[]` | `documents._id` | Reference, for recommendation/evaluation purposes |

MongoDB is not a relational database and these are not enforced foreign keys — referential integrity (e.g., not leaving orphaned postings after a document delete) is an **application-level responsibility**, implemented in the deletion logic (`INDEXING.md` §8.3). This is a deliberate, explainable trade-off of using MongoDB over a relational database.

---

## 5. Caching Strategy (Redis)

Not every query needs to hit MongoDB and recompute scoring from scratch.

| Cache Target | TTL | Reasoning |
|---|---|---|
| Full search result pages (`query + page number` as cache key) | 10 minutes | Documentation content changes infrequently; repeated identical queries (common — many users search similar terms) can be served from cache |
| `robots.txt` parsed rules (crawler-side, see `CRAWLER.md`) | 24 hours | Rarely changes, expensive to refetch every crawl session |
| Hot term posting lists | 5 minutes | Reduces MongoDB read load for frequently queried terms (e.g., "react", "docker") |

**Cache invalidation:** On any document add/update/delete affecting the index, invalidate cached search results — for a project at this scale, a simple approach (flush the entire search-result cache on any index write) is acceptable and easy to reason about; a more granular invalidation (only affected query caches) is documented as a future refinement once cache-hit-rate data justifies the added complexity.

---

## 6. Document Metadata Fields — Why Each One Exists

This table exists because in interviews, "why is this field here" is a very common probing question, and every field in this schema should have a one-sentence justified answer:

| Field | Why It Exists |
|---|---|
| `contentHash` | Enables content-level dedup and change detection without re-diffing full HTML |
| `terms[]` on `documents` | Enables O(terms in doc) index deletion instead of O(entire index) scan |
| `documentLength` | Required input to BM25's length-normalization term (`RANKING.md` §5.1) |
| `sourceType` | Drives both filtering (`SEARCH_API.md`) and ranking weight (`RANKING.md` §6.1) |
| `lastUpdatedAt` | Drives freshness scoring (`RANKING.md` §6.2) |
| `sessionId` (search_logs) | Enables Phase 3 recommendation features without requiring user accounts (non-goal) |

---

## Recommended Tools

| Tool | Purpose | Should We Use? |
|---|---|---|
| MongoDB Compass | Visual schema/index inspection during development | ✅ Yes |
| `mongoose` | Schema definition, validation, query building | ✅ Yes |
| Redis (via Docker) | Caching layer | ✅ Yes |
| MongoDB Atlas (free tier) or local Docker MongoDB | Hosting | ✅ Either — local for dev, Atlas free tier acceptable for deployed demo given student budget |

## Recommended Libraries

- `mongoose` — schema/model definitions and validation
- `ioredis` — Redis client for caching layer

## Recommended Folder Structure

```
services/shared/db/
├── models/
│   ├── RawPage.js
│   ├── Document.js
│   ├── IndexTerm.js
│   └── SearchLog.js
├── connection.js
└── cache/
    ├── redisClient.js
    └── searchResultCache.js
```

## Best Practices

- Keep raw and processed data in separate collections (`raw_pages` vs `documents`) so reprocessing never requires re-crawling.
- Enforce uniqueness on `url` at the database level (unique index), not just in application logic — prevents duplicate documents from ever being written even if the crawler's dedup check has a bug.
- Document every non-obvious field's purpose (Section 6) — this is what separates a schema you designed from one you copied.

## Common Mistakes

- Storing the full inverted index posting list without a `documentFrequency` field, forcing an expensive `postings.length` computation on every score calculation.
- Not separating raw and processed data, making any text-processing bug require a full re-crawl to fix.
- Forgetting to invalidate cached search results after index updates, silently serving stale results.
- Enforcing relational integrity only in application code with no database-level safety net (e.g., unique indexes) as a backstop.

## Learning Resources

- MongoDB official documentation on schema design patterns (mongodb.com/docs) — particularly the "subdocument array" and "referencing" pattern guides, directly relevant to Section 3.3's design choice.
- Redis documentation on TTL-based caching strategies.
- *Designing Data-Intensive Applications* (Kleppmann) — general schema/consistency trade-off reasoning applicable throughout.

## Future Improvements

- Migrate very large posting lists (approaching MongoDB's 16MB document limit) to a separate `postings` collection referenced by term, if/when this becomes a real constraint.
- Implement granular cache invalidation (only affected queries) instead of full-cache flush on index writes.
- Add TTL-based automatic archival of old `search_logs` entries once volume grows.

## Interview Questions

1. "Why did you separate `raw_pages` and `documents` into two collections instead of one?"
2. "How do you keep your inverted index consistent when a document is deleted, given MongoDB doesn't enforce foreign keys?"
3. "What happens to your `inverted_index` collection if a single term appears in 500,000 documents?"
4. "Walk me through your caching strategy and how you invalidate stale cache entries."
5. "Why is `documentLength` stored on the document instead of computed at query time?"
