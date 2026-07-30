# DevIndex Project Handoff

## Executive summary

The codebase is a real, hand-built Phase 1 IR prototype rather than a wrapper around Elasticsearch, Lunr, or FlexSearch. The core pieces are implemented and verified with the repository’s own scripts: shared text processing, inverted-index construction with positional data, TF-IDF ranking, and a crawler with robots checks, URL normalization, and content extraction. The biggest gaps relative to the docs are the missing REST API/frontend, missing BM25 and other Phase 2 features, and the absence of persistent database-backed storage or automated test infrastructure.

I verified the current behavior by running:

- `node scripts/testIndex.js`
- `node scripts/testSearch.js`
- `node scripts/Testphrasequery.js`
- `node scripts/Testurlnormalizer.js`
- `node scripts/Testcrawldomain.js`
- `node scripts/Testextractcontent.js`
- `node scripts/Testrobotscheck.js`
- `node scripts/Testlinkextractor.js`

---

## Part 1 — Text processing pipeline

### 1. Stage-by-stage analysis

#### 1. `src/TextProcessing/lowerCase.js`

- What it does: validates that the input is a string and lowercases it.
- Why it exists as a separate stage: case normalization should happen before tokenization so “React” and “react” are treated identically.
- Non-obvious design choice: it throws a TypeError for non-string input, which is stricter than silently coercing values.

#### 2. `src/TextProcessing/unicodeNormalize.js`

- What it does: applies Unicode NFC normalization via `str.normalize("NFC")`.
- Why it exists as a separate stage: it makes equivalent Unicode forms behave consistently before tokenization and stemming.
- Non-obvious design: it also throws on non-string input, which keeps the pipeline deterministic.

#### 3. `src/TextProcessing/lexerTokenizer.js`

- What it does: tokenizes text into objects like `{ value, type }`.
- Why it exists as a separate stage: indexing and querying need a shared representation of “terms” rather than raw text.
- Non-obvious design decisions:
  - It uses a prioritized regex list: URL, email, special language tokens, dotted identifiers, function calls, then generic `WORD`.
  - The regexes use the sticky `/y` flag and `regex.lastIndex = pos` to ensure matching starts at the current character.
  - The code explicitly checks `match.index == pos`, so it only accepts a match that actually begins at the current cursor.
  - It skips whitespace and advances one character for unmatched characters.
  - The token types are preserved even though the later stages mainly use `token.value`.

#### 4. `src/TextProcessing/stopWordRemover.js`

- What it does: removes a large hand-built stop-word list using a `Set`.
- Why it exists as a separate stage: common words like “the” and “and” add index size and noise without much retrieval value.
- Non-obvious design decisions:
  - It removes tokens based on their normalized value after tokenization.
  - The stop-word list is intentionally broad and domain-agnostic, but with some technical-documentation-oriented additions.

#### 5. `src/TextProcessing/stemming.js`

- What it does: applies Porter stemming via `natural`’s `PorterStemmer`.
- Why it exists as a separate stage: it reduces inflectional variants like “running” and “runs” to a shared stem.
- Non-obvious design decisions:
  - It mutates each token object in place by assigning `x.value = y`.
  - It is a lightweight rule-based normalization stage, not a full lemmatizer.

#### 6. `src/TextProcessing/pipeline.js`

- What it does: composes the stages into one shared function: lowercase → normalize → tokenize → remove stop words → stem.
- Why it exists as a separate stage: the project explicitly treats this as the single source of truth for all text normalization.
- Non-obvious design: the module comment states the critical rule that both indexing and querying must use the same pipeline. That is implemented directly.

### 2. How the pipeline is chained

The pipeline is linear and deterministic:

- `lowerCase(rawText)`
- `unicodeNormalize(lowered)`
- `lexer(normalized)`
- `removeStopWords(tokens)`
- `stemming(withoutStopWords)`

That means each stage gets the output of the previous stage, and the final result is a token list ready for indexing or query processing.

### 3. Is it the same function for indexing and querying?

Yes. I verified this directly from the call sites:

- Indexing uses it in `src/Indexing/buildIndex.js`: `const tokens = pipeline(doc.content);`
- Query processing uses it in `src/Search/search.js`: `const queryTokens = pipeline(query);`
- Phrase search also uses it in `src/Search/phraseSearch.js`: `const tokens = pipeline(phraseText);`

That is exactly the intended design, and the implementation matches the docs.

---

## Part 2 — Indexing & ranking

### 1. What `src/loadData.js` actually does

The loader reads JSON files from the sample-data folder and returns them as document objects with a stable `id` like `doc1`, `doc2`, etc. The important point is that it is a file-backed stand-in for a database. The current indexer expects each loaded document to have a `content` field, which the sample JSONs do.

### 2. Shape of the inverted index produced by `src/Indexing/buildIndex.js`

For each document, the indexer:

- runs the shared pipeline on `doc.content`
- stores the token count in `docLengths[doc.id]`
- counts term frequency and positions per document in a temporary object
- merges that into the global index

The resulting shape is:

- `index`: a term → entry map
- each term entry is:
  - `documentFrequency`
  - `postings: [{ docId, termFreq, position }]`

So the structure is effectively:

```js
{
  "react": {
    "documentFrequency": 2,
    "postings": [
      { "docId": "doc1", "termFreq": 3, "position": [12, 45, 78] },
      { "docId": "doc3", "termFreq": 1, "position": [22] }
    ]
  }
}
```

### 3. How docLengths, avgDocLength, and totalDocuments are computed

In `src/Indexing/buildIndex.js`:

- `docLengths[doc.id] = tokens.length`
- `totalTokensAcrossCorpus += tokens.length`
- `totalDocuments = documents.length`
- `avgDocLength = totalTokensAcrossCorpus / totalDocuments`

Why this matters:

- `docLengths` is used for length normalization in ranking.
- `avgDocLength` is part of the BM25-style interface even though the current TF-IDF implementation does not use it yet.
- `totalDocuments` is needed for IDF.

### 4. The actual TF-IDF formula in `src/Ranking/tfidf.js`

The implementation is not the textbook “cosine similarity” form; it is a simpler weighted sum:

- For each query term:
  - look up the term entry in the index
  - compute `idf = Math.log(totalDocuments / entry.documentFrequency)`
  - for each posting:
    - `docLength = docLengths[docId] || 1`
    - `tf = termFreq / docLength`
    - `tfidf = tf * idf`
    - add that value into the document’s accumulated score

So the code uses this real formula:

$$
score(d,q)=\sum_{t \in q} \left(\frac{tf(t,d)}{|d|} \times \log\left(\frac{N}{df(t)}\right)\right)
$$

where:

- `tf(t,d)` is `termFreq`
- `|d|` is `docLengths[docId]`
- `N` is `totalDocuments`
- `df(t)` is `documentFrequency`

This is exactly what the code does, not a more complex BM25 variant.

---

## Part 3 — Search

### 1. Query → pipeline → scorer → ranked results flow in `src/Search/search.js`

The flow is:

1. destructure the index bundle: `index`, `docLengths`, `avgDocLength`, `totalDocuments`, `documents`
2. run the query through the shared `pipeline(query)`
3. convert the tokens to plain query terms: `queryTokens.map((t) => t.value)`
4. call the scorer with the built-in TF-IDF function
5. map scored doc IDs back to full document metadata (`title`, `url`, `sourceType`)

So the orchestration is simple and explicit. The ranking logic is isolated in `src/Ranking/tfidf.js`, and the search module just wires it together.

### 2. How `src/Search/phraseQuery.js` works

The phrase matcher:

- looks up posting lists for the two terms
- builds a `Map` from `docId` to position arrays
- for each document that contains both terms, it checks whether any position `p` in term1 has `p+1` in term2’s positions

That is a standard adjacency-based phrase check.

### 3. Does the phrase logic match the indexing logic?

I do not see a mismatch between the two. The indexer stores positions under the field `position`, and the phrase matcher reads `p.position ?? p.positions ?? []`. It then checks for `p + 1` adjacency. That is internally consistent.

The earlier “known bug” description does not reproduce in the current codebase. I verified it by running the phrase-query script, and the current implementation returned:

- `"cleanup function"` → `["doc1"]`
- `"react hook"` → `[]`
- `"event loop"` → `["doc4"]`

So the current implementation is behaving consistently with the positional indexing design.

One portability issue is worth noting:

- `src/Search/phraseSearch.js` imports `./Phrasequery.js`, but the actual file is `src/Search/phraseQuery.js`. On Windows this often works, but on case-sensitive systems such as Linux/CI it can break. That is a real cross-platform fragility, though not a semantic mismatch in the phrase algorithm itself.

---

## Part 4 — Crawler

### 1. What each crawler file does

#### `src/crawler/fetchPage.js`

- Fetches a page using `axios` with a custom `User-Agent`.
- Supports conditional requests via `If-None-Match` and `If-Modified-Since`.
- Returns `{ url, rawHtml, httpStatus, headers }`.
- Returns `rawHtml: null` when the server responds `304 Not Modified`.

#### `src/crawler/linkExtractor.js`

- Loads page HTML with `cheerio`.
- Extracts `<a href="...">` values and returns them as an array of raw link strings.

#### `src/crawler/urlNormalizer.js`

- Canonicalizes URLs for deduplication and queueing.
- Rejects non-HTTP/HTTPS schemes and fragment-only URLs.
- Lowercases hostnames.
- Removes `#` fragments.
- Drops tracking query params like `utm_*`, `fbclid`, and `gclid`.
- Normalizes trailing slashes so `/path/` becomes `/path`.
- Returns `null` for invalid or unsupported URLs.

#### `src/crawler/isAllowedDomain.js`

- Validates that a normalized URL is within one of the configured allowed domains.
- Compares hostnames case-insensitively and ignores `www.` prefixes.

#### `src/crawler/robotsCheck.js`

- Fetches and caches `robots.txt` per origin.
- Uses `robots-parser` to evaluate whether `DevIndexBot` may fetch a URL.
- If `robots.txt` returns 404 or the fetch fails, it defaults to allowing the crawl.

#### `src/crawler/retryRequest.js`

- Retries an async operation up to `maxRetries` times.
- Waits `retryDelay` milliseconds between attempts.
- Throws the last error if all retries fail.

#### `src/crawler/ratelimiter.js`

- Implements per-host rate limiting.
- Uses `requestsPerSecond` to compute a delay.
- Ensures requests to the same hostname are spaced correctly.

#### `src/crawler/contentHasher.js`

- Computes a SHA-256 hash of raw HTML.
- Used to detect unchanged content and support conditional crawling.

#### `src/crawler/crawlDomain.js`

- The main per-source crawler.
- Accepts a `source` object with `seedUrl`, `allowedDomains`, `sourceType`, and `crawlPolicy`.
- Returns stats: `{ crawled, created, updated, unchanged, failed }`.

### 2. `src/crawler/crawlDomain.js` crawl flow

The crawl loop is a FIFO breadth-first traversal:

- Start with `queue = [source.seedUrl]` and `queued = new Set([source.seedUrl])`.
- Maintain `visited = new Set()` for deduplication.
- Respect `source.crawlPolicy.maxPages` as a hard crawl limit.
- Use `RateLimiter.wait(normalizedUrl)` before each request.

For each queued URL:

1. Normalize the URL with `normalizeUrl(currentUrl)`.
2. Skip if normalization fails or the URL is already `visited`.
3. Skip if `isAllowedDomain(normalizedUrl, source.allowedDomains)` is false.
4. Check `robots.txt` with `isAllowed(normalizedUrl)`.
5. If allowed, load the existing page record via `findByUrl(normalizedUrl)`.
6. Fetch the page using `retryRequest(() => fetchPage(normalizedUrl, { etag, lastModified }), maxRetries, retryDelay)`.
7. If the page returns `304`, call `markUnchanged(normalizedUrl)` and increment `stats.unchanged`.
8. Otherwise, compute `contentHash`, assemble `pageData`, and call `saveRawPage(pageData)`.
9. Update stats based on `saveRawPage` result: `created`, `updated`, or `unchanged`.
10. Mark the URL visited and extract links from `page.rawHtml`.
11. Normalize outgoing links with `normalizeUrl(link, normalizedUrl)`.
12. Enqueue each normalized outbound link if it is allowed, not visited, and not already queued.

### 3. Crawl return values and persisted state

The function returns a stats object with counters:

- `crawled`: total pages processed
- `created`: new pages inserted
- `updated`: existing pages updated
- `unchanged`: pages that were still fresh or unchanged
- `failed`: pages that failed during fetch/save

If an error occurs while crawling a URL, it is logged, the `failed` counter increments, and the crawler saves a partial failed page record with `rawHtml: null`, `httpStatus: null`, and `lastCrawlError`.

### 4. `src/crawler/crawlAlldomains.js` orchestration

This module is the top-level crawl driver:

- Loads the MongoDB connection via `connectDB()`.
- Reads crawler source definitions from `config/crawlSoruce.js`.
- Iterates sequentially over each source.
- Calls `crawlDomain(source)` for each configured source.
- Aggregates overall statistics across domains:
  - `domains`
  - `crawled`
  - `created`
  - `updated`
  - `unchanged`
  - `failed`
- Logs a final summary table and returns `overallStats`.

### 5. What the crawler produces

For each fetched page the crawler stores a raw page document with fields including:

- `url`
- `domain`
- `sourceType`
- `rawHtml`
- `httpStatus`
- `lastModifiedHeader`
- `etag`
- `contentHash`
- `crawledAt`
- `lastCrawlError`

These records are saved through `saveRawPage()` in `src/crawler/crawlRepository.js`.

### 6. Notes on the crawler architecture

- The crawler is domain-aware and only follows links within configured allowed domains.
- It uses per-host rate limiting, robots.txt compliance, and retry logic.
- Link extraction is simple: it returns raw `href` values and normalization handles invalid or unsupported links.
- The crawler is sequential and not parallelized.
- The queue is managed in-memory, so it is useful for prototype crawls but not yet optimized for large-scale or distributed crawling.

---

## Part 5 — Summary and roadmap gap analysis

---

## Part 5 — Summary and roadmap gap analysis

### 1. End-to-end narrative of the current system

The current pipeline is:

- raw page HTML is fetched by the crawler
- content is extracted and clean text is produced
- that text is processed through the shared pipeline
- the indexed tokens are stored in an in-memory inverted index with term positions and document frequencies
- search queries are processed through the same pipeline
- the ranking module scores matching documents by TF-IDF and returns ranked results with title/URL metadata

That is a coherent, end-to-end prototype.

### 2. Verified working vs. written but unverified

| Component                   | Status                             | Evidence                                                                        |
| --------------------------- | ---------------------------------- | ------------------------------------------------------------------------------- |
| Shared text pipeline        | Verified                           | I ran the index/search scripts and observed actual ranked results               |
| Inverted index construction | Verified                           | `scripts/testIndex.js` built an index and printed term postings                 |
| TF-IDF ranking              | Verified                           | `scripts/testSearch.js` returned ranked results                                 |
| Phrase query                | Verified                           | `scripts/Testphrasequery.js` returned expected positives/negatives              |
| URL normalization           | Verified                           | `scripts/Testurlnormalizer.js` produced the expected canonical forms            |
| Single-domain crawler       | Verified                           | `scripts/Testcrawldomain.js` successfully crawled 5 pages                       |
| Content extraction          | Verified                           | `scripts/Testextractcontent.js` returned cleaned text from a live page          |
| Link extraction             | Verified                           | `scripts/Testlinkextractor.js` returned the expected normalized link set        |
| Robots check                | Verified                           | `scripts/Testrobotscheck.js` ran against live URLs                              |
| Multi-domain crawl          | Not fully verified in this session | The script exists, but the run was skipped by the environment                   |
| Automated test suite        | Not implemented                    | `package.json` still has a placeholder `"test"` script that exits with an error |

### 3. Roadmap phase status using the roadmap’s own phases

| Phase                                | Status                           | Assessment                                                                                                                                                                    |
| ------------------------------------ | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase 0 — Foundation & Documentation | In Progress / mostly done        | The docs exist and are fairly detailed, but they are still draft-level and there is no visible GitHub project board or README-driven project management artifact in the repo. |
| Phase 1 — Classical Search Engine    | In Progress / mostly implemented | The crawler, text processor, inverted index, TF-IDF search, and manual verification scripts are present and working. What is missing is the documented REST API and frontend. |
| Phase 2 — Better Ranking             | Not started / partial            | TF-IDF is implemented, but BM25 is not. Phrase queries exist, but there is no evaluation framework or source-weighting logic.                                                 |
| Phase 3 — Recommendation Engine      | Not started                      | No query logs, no related-doc recommendations, nothing resembling a recommendation module.                                                                                    |
| Phase 4 — Semantic Search            | Not started                      | No embedding generation, no vector DB, no hybrid retrieval.                                                                                                                   |
| Phase 5 — RAG                        | Not started                      | No LLM-backed QA flow.                                                                                                                                                        |
| Phase 6 — AI Assistant               | Not started                      | No conversational interface or tool-use layer.                                                                                                                                |

### 4. Major discrepancies between the docs and the actual code

- The docs describe a MongoDB-backed system with raw pages, documents, and inverted index collections, but the current implementation is file-based and in-memory.
- The docs describe a Search API and frontend, but the repo currently has no Express API or React UI.
- The docs describe BM25, source weighting, freshness, and evaluation as Phase 2 work, but the code currently implements only TF-IDF.
- The docs describe robust production-like crawl infrastructure (queue, retries, Redis/BullMQ), but the current crawler is a simple in-memory BFS implementation with a basic delay and no queue worker system.
- The docs describe a full testing setup, but the repository currently has manual scripts instead of automated tests.

## Bottom line

The project is currently a credible, code-backed Phase 1 prototype with genuine IR mechanics implemented from scratch. It is strong as a learning and interview artifact, but it is not yet a full Phase 1 product according to the roadmap and PRD. The biggest next step is to turn the current prototype into a more complete and verifiable system by adding:

- a real API layer,
- automated tests,
- BM25 and phrase-query evaluation,
- and a more persistent storage path than the current file-based setup.
