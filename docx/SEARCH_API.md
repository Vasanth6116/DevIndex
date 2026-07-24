# Search API
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `DATABASE.md`, `RANKING.md`, `INDEXING.md`, `FRONTEND.md`

---

## 1. API Design Philosophy

The Search API is the single entry point that the frontend (and, later, the RAG/AI Assistant service) talks to — it is the boundary that hides all IR complexity (indexing, scoring, caching) behind a clean, versionable REST contract. Clients should never need to know whether results came from TF-IDF, BM25, or a hybrid semantic+lexical score — that's an internal implementation detail.

---

## 2. Base URL & Versioning

```
Base URL: https://api.devknowledgesearch.com/api/v1
```

Versioning via URL path (`/v1/`) rather than headers — simpler to reason about, test with Postman, and demo, at this project's scale.

---

## 3. Endpoints

### 3.1 `GET /search`

Executes a search query and returns ranked, paginated results.

**Query Parameters:**

| Param | Type | Required | Default | Description |
|---|---|---|---|---|
| `q` | string | Yes | — | The search query |
| `page` | integer | No | 1 | Page number (1-indexed) |
| `limit` | integer | No | 10 | Results per page (max 50) |
| `sourceType` | string | No | (all) | Filter: `official_docs` \| `engineering_blog` \| `educational` |
| `sort` | string | No | `relevance` | `relevance` \| `freshness` |

**Example Request:**
```
GET /api/v1/search?q=useeffect+cleanup+function&page=1&limit=10&sourceType=official_docs
```

**Example Response (200 OK):**
```json
{
  "query": "useeffect cleanup function",
  "page": 1,
  "limit": 10,
  "totalResults": 47,
  "totalPages": 5,
  "tookMs": 34,
  "results": [
    {
      "id": "665f1a2b3c4d5e6f7a8b9c0d",
      "title": "Synchronizing with Effects – React",
      "url": "https://react.dev/learn/synchronizing-with-effects",
      "snippet": "...the cleanup function runs before the component is removed from the UI, and also before...",
      "sourceType": "official_docs",
      "domain": "react.dev",
      "score": 8.42,
      "lastUpdatedAt": "2026-03-11T00:00:00.000Z"
    }
  ]
}
```

**Error Responses:**

| Status | Condition | Body |
|---|---|---|
| 400 | Missing `q` param | `{ "error": "Query parameter 'q' is required." }` |
| 400 | Invalid `sourceType` value | `{ "error": "Invalid sourceType. Must be one of: official_docs, engineering_blog, educational." }` |
| 429 | Rate limit exceeded | `{ "error": "Too many requests. Please slow down." }` |
| 500 | Internal error | `{ "error": "Internal server error." }` (never leak stack traces to clients) |

---

### 3.2 `GET /suggest` (Phase 2)

Autocomplete/query suggestions, based on the term vocabulary already present in the inverted index and/or historical `search_logs`.

**Query Parameters:**

| Param | Type | Required | Description |
|---|---|---|---|
| `q` | string | Yes | Partial query typed so far |
| `limit` | integer | No | Max suggestions (default 5) |

**Example Response:**
```json
{
  "suggestions": [
    "useeffect cleanup function",
    "useeffect dependency array",
    "useeffect vs uselayouteffect"
  ]
}
```

---

### 3.3 `GET /related` (Phase 3)

Returns related documents for a given result, based on content similarity (`ROADMAP.md` Phase 3).

**Query Parameters:**

| Param | Type | Required | Description |
|---|---|---|---|
| `docId` | string | Yes | Document ID to find related content for |
| `limit` | integer | No | Max related docs (default 5) |

---

### 3.4 `POST /ask` (Phase 5 — RAG)

Natural-language question answering grounded in indexed documentation.

**Request Body:**
```json
{
  "question": "Why does my useEffect cleanup function run twice in development?"
}
```

**Example Response:**
```json
{
  "answer": "In React 18's Strict Mode, effects are intentionally mounted, cleaned up, and remounted once in development to help surface bugs in cleanup logic...",
  "citations": [
    { "title": "Synchronizing with Effects", "url": "https://react.dev/learn/synchronizing-with-effects" }
  ]
}
```

---

### 3.5 `GET /health`

Basic health check for monitoring/deployment (`DEPLOYMENT.md`).

**Example Response:**
```json
{ "status": "ok", "uptime": 34521, "mongoConnected": true, "redisConnected": true }
```

---

## 4. Request Flow (Detailed — `/search`)

```
Client Request
      │
      ▼
[Rate Limiter Middleware] ── reject if over limit ──▶ 429
      │
      ▼
[Input Validation] ── reject malformed params ──▶ 400
      │
      ▼
[Cache Check] (Redis) ── cache hit ──▶ return cached response
      │ cache miss
      ▼
[Text Processing Pipeline] (shared module, TEXT_PROCESSING.md)
      │
      ▼
[Inverted Index Lookup] (INDEXING.md) — fetch posting lists per query term
      │
      ▼
[Ranking Engine] (RANKING.md) — BM25 + source weight + freshness
      │
      ▼
[Pagination + Response Formatting]
      │
      ▼
[Cache Write] (Redis, TTL per DATABASE.md §5)
      │
      ▼
JSON Response to Client
```

---

## 5. Security Considerations

| Concern | Mitigation |
|---|---|
| NoSQL injection via query params | Never interpolate raw user input into MongoDB queries; use parameterized `mongoose` query builders, validate/sanitize all inputs |
| Denial of service via expensive queries | Enforce `limit` max (50), rate-limit per IP (`express-rate-limit`) |
| Leaking internal errors | Catch-all error middleware returns generic messages; log full details server-side only (`winston`) |
| CORS | Explicitly allow only the known frontend origin(s), not `*`, once deployed |

---

## 6. Response Time Budget

Per `PRD.md` NFR (sub-300ms p95 latency), an approximate budget:

| Stage | Budget |
|---|---|
| Text processing (query) | ~5ms |
| Index lookup (MongoDB) | ~30-80ms (depends on posting list size, cache state) |
| Ranking/scoring computation | ~10-30ms (depends on candidate set size) |
| Serialization + network | ~10ms |
| **Total (cache miss)** | **~55-125ms**, well within the 300ms budget |
| **Total (cache hit)** | **~5-15ms** |

---

## Recommended Tools

| Tool | Purpose | Should We Use? |
|---|---|---|
| Postman / Insomnia | Manual API testing, documenting example requests | ✅ Yes |
| `express-rate-limit` | Per-IP rate limiting middleware | ✅ Yes |
| `express-validator` or `zod` | Request validation | ✅ Yes — `zod` recommended for TypeScript-friendly schema validation if the project adopts TS |
| Swagger/OpenAPI (via `swagger-jsdoc`) | Auto-generated API documentation | ⚠️ Nice-to-have, not required for MVP |

## Recommended Libraries

- `express` — routing/middleware (per `TECH_STACK.md`)
- `express-rate-limit` — rate limiting
- `zod` or `express-validator` — input validation
- `cors` — CORS configuration
- `winston` — request/error logging

## Recommended Folder Structure

```
services/search-api/
├── src/
│   ├── routes/
│   │   ├── search.js
│   │   ├── suggest.js
│   │   ├── related.js
│   │   ├── ask.js
│   │   └── health.js
│   ├── middleware/
│   │   ├── rateLimiter.js
│   │   ├── validateQuery.js
│   │   └── errorHandler.js
│   ├── controllers/
│   │   └── searchController.js     # orchestrates pipeline → index → ranking → cache
│   └── app.js
└── tests/
    └── search.integration.test.js
```

## Best Practices

- Never let the API layer contain IR logic directly — it should only orchestrate calls into the text-processing, indexing, and ranking modules, keeping those testable in isolation.
- Version the API from day one (`/v1/`) even as a solo project — demonstrates forward-thinking API design.
- Return consistent error shapes (`{ error: string }`) across all endpoints.

## Common Mistakes

- Building search logic directly inside Express route handlers instead of delegating to well-tested, separately-unit-tested modules.
- Not validating `limit`/`page` params, allowing a client to request an enormous result set.
- Forgetting to cache-invalidate after index writes, serving stale results silently (see `DATABASE.md` §5).
- Leaking internal error details (stack traces, DB errors) directly to API clients.

## Learning Resources

- REST API design best practices (e.g., Microsoft REST API Guidelines, or Stripe's public API docs as a well-regarded real-world example).
- `express-rate-limit` and `zod` official documentation.
- OpenAPI/Swagger specification — worth a light read even if not fully implemented for this project.

## Future Improvements

- Add OpenAPI/Swagger auto-generated documentation.
- Add GraphQL as an alternative query interface once REST proves insufficient for complex filtering needs (not currently justified).
- Add authenticated admin endpoints for manually triggering crawls/reindexing (currently out of scope per non-goals).

## Interview Questions

1. "Walk me through everything that happens between a client hitting `/search` and getting a response back."
2. "How do you prevent someone from injecting malicious input through your search query parameter?"
3. "Why version your API if you're the only consumer right now?"
4. "What's your caching strategy, and how do you avoid serving stale data after the index changes?"
5. "How would you extend this API to support the RAG-powered `/ask` endpoint without breaking existing clients?"
