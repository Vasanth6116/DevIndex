# DevIndex Interview Preparation

This document contains everything you need to know to confidently explain the **DevIndex** project in a technical interview. It explains the *actual implementation*, why decisions were made, and future architectural improvements.

---

## 30-Second Project Explanation

> "DevIndex is a developer-focused search engine designed to index and retrieve technical documentation. I built it because generic search engines often return SEO-optimized spam instead of official docs. DevIndex crawls whitelisted developer sources, processes the text, and stores it in a custom inverted index. When a user searches, the query is scored using a combined ranking algorithm that evaluates textual relevance with BM25, and multiplies it by source authority and freshness signals to ensure the most reliable, up-to-date documentation ranks highest."

---

## 1. PROJECT OVERVIEW

* **What DevIndex is:** A specialized search engine for technical documentation and programming resources.
* **What problem it solves:** General search engines often prioritize blogs or outdated tutorials over official documentation. DevIndex specifically indexes high-quality developer resources to provide authoritative answers quickly.
* **Who it is designed for:** Software engineers and developers seeking reliable technical references.
* **Current project scope:** Custom web crawler, text processing pipeline, in-memory inverted index, modular ranking system (BM25 + Authority + Freshness), MongoDB for raw storage, Express API, and a React frontend.
* **Future planned capabilities:** Semantic search (embeddings), Hybrid Search (BM25 + Vector Search), and RAG (Retrieval-Augmented Generation) for an AI assistant.

---

## 2. COMPLETE SYSTEM ARCHITECTURE

```mermaid
flowchart TD
    subgraph Frontend
        User[User] --> UI[React UI]
    end

    subgraph Backend API
        UI --> API[Express API]
        API --> SearchController[Search Controller]
    end

    subgraph Core Search Engine
        SearchController --> Orchestrator[Search Orchestrator - search.js]
        Orchestrator --> QueryPipeline[Text Processing Pipeline]
        QueryPipeline --> IndexLookup[Inverted Index Lookup]
        IndexLookup --> BM25[BM25 Scoring]
        BM25 --> CombinedScorer[Combined Scorer]
        
        CombinedScorer --> Authority[Source Authority Weight]
        CombinedScorer --> Freshness[Freshness Boost]
    end

    subgraph Ingestion & Storage
        Web[Websites] --> Crawler[Crawler - crawlAllDomains.js]
        Crawler --> Mongo[(MongoDB - rawPage)]
        Mongo --> IndexBuilder[Index Builder - buildIndex.js]
        IndexBuilder --> InvertedIndex[(In-Memory Inverted Index)]
    end
    
    InvertedIndex -.-> IndexLookup
    CombinedScorer --> Results[Ranked Results]
    Results --> API
```

---

## 3. DATA FLOW

The complete lifecycle of a document from discovery to search retrieval:

```text
Source Website
      ↓
Crawler (crawlDomain.js) 
      ↓
Raw HTML
      ↓
MongoDB (rawPage model)
      ↓
Text Processing Pipeline (pipeline.js)
      ↓ (lowerCase -> unicodeNormalize -> lexerTokenizer -> stopWordRemover -> stemming)
Stemmed Tokens
      ↓
Indexer (buildIndex.js)
      ↓
Inverted Index (In-Memory Object)
      ↓
User Query
      ↓
Search Orchestrator (search.js)
      ↓
BM25 Base Score (bm25.js)
      ↓
Authority Signal (sourceAuthority.js)
      ↓
Freshness Signal (freshness.js)
      ↓
Combined Score (combinedScorer.js)
      ↓
Ranked Results to React UI
```

---

## 4. CRAWLER ARCHITECTURE

The crawler (`src/crawler/crawlDomain.js`) is responsible for fetching raw HTML from whitelisted domains and saving it for indexing.

**Control Flow:**
1. **Bootstrap:** `crawlAllDomains.js` iterates over a list of whitelisted sources (e.g., `crawlSources` array), and calls `crawlDomain` for each.
2. **Queue Management:** An array `queue` holds discovered URLs. A `Set` (`visited`) tracks crawled URLs.
3. **URL Validation:** The URL is normalized. We check if it is within `allowedDomains` and not already in `visited`.
4. **Robots.txt & Rate Limiting:** We verify `robots.txt` rules and enforce a crawl delay.
5. **HTTP Request:** The page is fetched. If a document already exists in DB, it sends `etag`/`lastModifiedHeader` for conditional GETs (returns 304 Not Modified if unchanged).
6. **Processing & Storage:** We generate a SHA-256 hash of the content (`contentHasher.js`). The raw HTML and metadata (`httpStatus`, `sourceType`, `crawledAt`, `etag`) are saved to MongoDB using the `RawPage` model.
7. **Link Extraction:** `extractLinks` pulls all anchor tags, normalizes them, and adds them to the queue if they pass whitelist rules.

> **If I add 20 more websites, what happens?**
> The crawler will process the seed URL of each new website, respect its robots.txt, and perform a breadth-first crawl within the allowed subdomains until the queue is exhausted.

> **Does the crawler continuously crawl?**
> No, currently it runs as a batch process (bootstrap). `crawledAt` is recorded at crawl time, but there is no continuous scheduler implemented yet. 

### Crawler Interview Questions

* **Why did you build your own crawler?** To have fine-grained control over extraction logic, respect for whitelists, and seamless integration with our specific MongoDB schema.
* **Why whitelist domains?** DevIndex focuses on authoritative developer documentation. Whitelisting prevents the index from being polluted with low-quality blogs or generic search results.
* **How do you prevent infinite crawling?** By tracking normalized URLs in a `visited` Set and strictly filtering against an `allowedDomains` list.
* **How do you handle duplicate URLs?** URLs are normalized (e.g., stripping fragments, resolving relative paths) before being checked against the `visited` Set and MongoDB unique index.
* **What happens if a website is unavailable?** The `retryRequest.js` handles transient errors. If it persistently fails, the error is logged into `lastCrawlError` in the database, and the crawler moves to the next URL.
* **When would Redis/BullMQ become useful?** Currently, the queue is an in-memory array. If we scale to millions of pages or introduce multiple distributed crawler workers, Redis/BullMQ would be necessary for a distributed queue and shared `visited` state.

---

## 5. TEXT PROCESSING ARCHITECTURE

The processing pipeline (`src/TextProcessing/pipeline.js`) transforms raw text into standard tokens.

1. **Lowercasing (`lowerCase.js`):** Converts all text to lowercase.
2. **Unicode Normalization (`unicodeNormalize.js`):** Removes accents and normalizes character representations.
3. **Tokenization (`lexerTokenizer.js`):** Splits the text into individual word tokens.
4. **Stop-Word Removal (`stopWordRemover.js`):** Removes common words (e.g., "the", "and") that don't add semantic value to the search.
5. **Stemming (`stemming.js`):** Reduces words to their root form (e.g., using a Porter Stemmer logic like reducing "rendering" to "render").

**Example:**
* Input: `"React Components are rendering efficiently"`
* Output: `["react", "compon", "render", "effici"]`

**Trade-offs:** Stemming can be aggressive (e.g., mapping unrelated words to the same stem or producing non-words), and aggressive stop-word removal can hurt queries where common words matter (e.g., "to be or not to be"). Both index and queries run through the *exact same pipeline* to ensure a match.

---

## 6. INVERTED INDEX ARCHITECTURE

An inverted index is a data structure mapping terms to the documents that contain them, enabling O(1) lookups instead of scanning every document (O(N)).

Implementation (`src/indexing/buildIndex.js`):
* Computes `termFreq` and `position` for every term in every document.
* Builds an in-memory dictionary where keys are terms and values contain `documentFrequency` and a `postings` array.
* Computes `docLengths` and `avgDocLength` necessary for BM25 calculation.

**Example Structure:**
```javascript
{
  "react": {
    documentFrequency: 3,
    postings: [
      { docId: "doc1", termFreq: 5, position: [10, 45, 102] },
      { docId: "doc4", termFreq: 1, position: [12] },
      { docId: "doc7", termFreq: 2, position: [5, 99] }
    ]
  },
  "hook": {
    documentFrequency: 2,
    postings: [
      { docId: "doc1", termFreq: 3, position: [11, 46, 103] },
      { docId: "doc3", termFreq: 1, position: [8] }
    ]
  }
}
```

---

## 7. SEARCH ARCHITECTURE

The search orchestrator (`src/search/search.js`) ties it all together:

1. **User Query:** `"react hooks"`
2. **Pipeline:** Query goes through `pipeline.js` → `["react", "hook"]`
3. **Scorer Invoked:** `scoreDocumentsCombined` is called with the query terms and the index.
4. **BM25 Execution:** Retrieves postings for "react" and "hook", calculates BM25 scores.
5. **Metadata & Signals:** Adds `title`, `url`, `sourceType` and applies `authority` and `freshness` multipliers.
6. **Sorting:** Documents sorted descending by final score.
7. **Response:** Returns paginated JSON to the frontend.

---

## 8. TF-IDF RANKING

* **TF (Term Frequency):** How often a term appears in a document.
* **IDF (Inverse Document Frequency):** Emphasizes rare terms.
* **Formula:** `TF * log(N / DF)`

**Why TF-IDF was replaced:** TF-IDF suffers from "term frequency saturation" (repeating a word 100 times makes the document score too high) and has no inherent mechanism to penalize excessively long documents that naturally have higher term counts.

---

## 9. BM25 RANKING

BM25 (`src/ranking/bm25.js`) improves on TF-IDF. 

**Formula Intuition:**
* **`k1` (Saturation):** Controls how quickly the term frequency saturates. If `k1=1.5`, repeating a word 10 times doesn't give 10x the score; it asymptotically flattens out, preventing keyword stuffing.
* **`b` (Length Normalization):** Penalizes long documents. If a document is much longer than `avgDocLength`, its term frequency is discounted because long documents are naturally likely to contain more keyword matches.

The implementation iterates over `queryTerms`, fetches `entry.postings`, calculates the BM25 formula, and accumulates the score per `docId`.

---

## 10. SOURCE AUTHORITY

Not all technical content is equal. Official docs are better than random blogs.
`src/ranking/sourceAuthority.js` assigns static multipliers based on source types.

**Implementation Example:**
```javascript
const authorityMultiplier = getAuthorityWeight(doc.sourceType);
// Official Docs = 1.5x
// GitHub Repos = 1.2x
// Dev Blogs = 1.0x
const authoritySignal = 1 + (authorityMultiplier - 1) * config.authorityWeight;
```

**Weakness:** Static weights are inflexible. If a highly reputable blog (like Martin Fowler's) is categorized generically, it receives the same weight as a low-quality blog.

---

## 11. FRESHNESS SIGNAL

Developer tools evolve quickly. A document from 2018 about React is likely outdated.

`src/ranking/freshness.js` applies a time-decay boost.
* Documents closer to the current date (based on `crawledAt` or `publishedAt`) get a multiplier > 1.0.
* A half-life formula dictates how quickly the boost decays over time.

**Limitation:** `PLANNED`
Because the crawler currently only runs at bootstrap, the `crawledAt` date will eventually become stale. 
**Future Architecture:** A scheduler (e.g., cron/BullMQ) should trigger a periodic crawl to check Etags/Last-Modified headers, update `crawledAt`, and re-index.

---

## 12. COMBINED SCORER

The `src/ranking/combinedScorer.js` orchestrates all signals:

```javascript
Final Score = BM25 Base Score × Authority Multiplier × Freshness Multiplier
```
It utilizes a configuration object (`COMBINED_SCORER_CONFIG`) with boolean toggles to enable/disable signals for easy A/B testing and algorithmic tuning.

---

## 13. SEARCH QUALITY EVALUATION

Scripts like `scripts/compareRankingStrategies.js` and `scripts/testPhase2.js` evaluate search quality using metrics:

* **Precision@K:** Out of the top K results returned, how many are actually relevant?
* **Recall@K:** Out of all relevant documents in the database, how many appeared in the top K?
* **MRR (Mean Reciprocal Rank):** Evaluates the rank of the *first* correct answer. (1 / rank). If the answer is 1st, MRR is 1.0. If 2nd, MRR is 0.5.
* **nDCG (Normalized Discounted Cumulative Gain):** Measures ranking quality, heavily penalizing relevant results that appear lower down the list.

These allow us to definitively prove that BM25 + Signals > TF-IDF.

---

## 14. DATABASE ARCHITECTURE

**MongoDB** is used via Mongoose.
The core model is `RawPage` (`src/db/models/rawPage.js`).
* **Schema Fields:** `url` (unique), `domain`, `sourceType`, `rawHtml`, `contentHash`, `etag`, `lastModifiedHeader`, `crawledAt`.
* **Flow:** Documents are permanently stored in MongoDB. On server startup, the indexer queries MongoDB, processes the text, and calculates the inverted index entirely in memory.

---

## 15. BACKEND/API ARCHITECTURE

The API is built with **Express.js** (`services/search-api`).
* **Flow:** `HTTP GET /search?q=query` → `Search Route` → `Search Controller` → calls `search.js` → `Combined Scorer` → Returns JSON Response.
* The API acts as a thin wrapper over the core search engine logic, handling HTTP validation, error handling, and JSON serialization.

---

## 16. FRONTEND ARCHITECTURE

Built with **React** (`frontEnd-Final`).
* **Components:** `Home.jsx` (Search input) and `Search.jsx` (Results view).
* **State Management:** Standard React state handles `loading`, `error`, and `results`. 
* **Flow:** User types in input -> Fetch request sent to Express API -> Results mapped and rendered as clickable links displaying the `title`, `url`, and a snippet.

---

## 17. DESIGN DECISIONS

* **Why an inverted index?** Scanning every document in the database for keyword matches (like `LIKE %query%` in SQL) is O(N) and too slow. An inverted index enables O(1) lookups.
* **Why BM25 over TF-IDF?** BM25 handles term saturation and document length normalization, preventing long documents or keyword-stuffed pages from dominating the results.
* **Why modular ranking signals?** Extracting authority and freshness from the base text score allows us to independently tune weights and conduct A/B testing without rewriting the core BM25 math.
* **Why Node.js?** Allows sharing JavaScript code (like the text processing pipeline) seamlessly between the crawler, backend, and potentially the frontend.

---

## 18. TRADE-OFFS AND LIMITATIONS

* **In-Memory Index:** The entire inverted index lives in RAM. If we reach 1 million documents, Node.js will run out of memory. 
* **Single-Node Crawler:** The crawler is synchronous and non-distributed. It cannot scale to billions of pages.
* **Static Authority:** Using hardcoded weights for domains doesn't reflect the varying quality of individual pages *within* a domain.
* **No Semantic Search:** If a user searches "how to update UI", and the document says "render view", BM25 will fail because there is no exact keyword match.

---

## 19. SCALABILITY — "WHAT IF THIS HAD 1 MILLION DOCUMENTS?"

If the index grew to 1 million documents, the current architecture would break.
* **Crawler:** We would need a distributed crawler using Redis and BullMQ, where multiple Node.js worker instances pull URLs from a shared queue.
* **Index:** The in-memory JavaScript object would exhaust RAM. We would need to persist the inverted index to disk (like Lucene does) or migrate to **Elasticsearch / OpenSearch**.
* **Database:** MongoDB would need sharding based on the `domain` to distribute read/write load.

---

## 20. "WHY NOT X?" QUESTIONS

* **Why not Elasticsearch?** Building the inverted index and BM25 scorer from scratch demonstrates a deep understanding of core search engine mechanics, rather than just plugging into a black box.
* **Why not vector DBs / Embeddings from the beginning?** Keyword search (BM25) is incredibly fast, computationally cheap, and highly effective for technical terminology (e.g., searching for specific error codes or function names). Vectors struggle with exact keyword matches. The ideal future state is a Hybrid Search (BM25 + Vectors).
* **Why MongoDB?** Crawling generates unstructured/semi-structured HTML documents. A NoSQL document store is a perfect fit for storing raw HTML alongside flexible metadata without strict schema migrations.

---

## 21. FUTURE ARCHITECTURE

```text
Phase 1: TF-IDF (Implemented)
        ↓
Phase 2: BM25 + Signals (Implemented)
        ↓
Phase 3: Semantic Search (Planned) -> Embeddings via OpenAI/HuggingFace stored in a Vector DB.
        ↓
Phase 4: Hybrid Search -> Combining BM25 exact matches with Vector semantic matches using Reciprocal Rank Fusion (RRF).
        ↓
Phase 5: RAG -> Passing top retrieved documents to an LLM to synthesize a direct answer.
```

---

## 22. INTERVIEW CHEAT SHEET

* **Architecture:** React -> Express -> search.js -> BM25 + Signals -> In-memory Index <- MongoDB <- Crawler.
* **Crawler:** Whitelisted, single-thread, stores HTML in Mongo, respects robots.txt.
* **Index:** Maps words to arrays of documents. Built entirely in memory on startup.
* **BM25:** Advanced TF-IDF. Fixes keyword stuffing (k1) and long document bias (b).
* **Authority:** Multiplies score based on source type (Official Docs > Blogs).
* **Freshness:** Time decay multiplier favoring recently crawled/published docs.
* **Evaluation:** MRR (rank of first correct answer), nDCG (overall ranking quality).

**Key Terms:**
* **Crawler:** Script that traverses web links to download content.
* **Inverted index:** Data structure mapping terms to document IDs.
* **Posting list:** The array of document IDs (and metadata) for a specific term.
* **BM25 `k1`:** Term frequency saturation parameter.
* **BM25 `b`:** Document length normalization parameter.
* **Precision@K:** Percentage of relevant results in the top K.
* **Hybrid search:** Combining classical BM25 scoring with vector similarity.
* **RAG:** Retrieval-Augmented Generation (Search + LLM summary).

---

## 23. HOW I WOULD EXPLAIN DEVINDEX

> "I built DevIndex because I was frustrated with generic search engines returning SEO-optimized spam instead of official technical documentation. 
>
> To solve this, I built a custom crawler in Node.js that targets whitelisted developer domains. It fetches the HTML, respects robots.txt, and saves the raw pages into MongoDB.
>
> At startup, the engine runs a text processing pipeline—lowercasing, tokenizing, and stemming the text—and builds an in-memory inverted index. 
>
> When a user searches via the React frontend, the Express API routes the query to the search orchestrator. I implemented BM25 from scratch because basic TF-IDF suffers from term saturation and long-document bias. To make the results even better, the BM25 base score is multiplied by custom signals: Source Authority (so official docs outrank blogs) and Freshness (so newer docs outrank deprecated ones). 
>
> Currently, the system runs entirely in memory, which is blazing fast but limits scalability to a small corpus. My next planned phase is to introduce Semantic Search using embeddings, eventually combining it with BM25 via Reciprocal Rank Fusion to create a state-of-the-art Hybrid Search engine."
