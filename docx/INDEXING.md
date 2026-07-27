# Indexing

## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `TEXT_PROCESSING.md`, `RANKING.md`, `DATABASE.md`, `SYSTEM_ARCHITECTURE.md` (Decision #4)

---

## 1. Why Indexing Is the Heart of This Project

Everything before this stage (crawling, text processing) exists to produce clean tokens. Everything after this stage (ranking, search API) exists to _use_ the index. The index itself is the core data structure that makes search fast — without it, "search" would mean scanning every document's full text on every query (an O(N × document length) linear scan), which does not scale even at project scale (10,000+ documents).

This document explains the inverted index in full — the same structure used (in far more sophisticated form) by every real search engine, including Elasticsearch/Lucene internally. Understanding it from first principles is the single strongest piece of evidence that this project isn't a "wrapper" around someone else's search library.

---

## 2. Forward Index vs. Inverted Index

### 2.1 Forward Index

A **forward index** maps document → list of terms it contains. This is the "natural" way to think about documents, but it's the wrong direction for search.

```
Forward Index:
doc1 → [react, hook, useeffect, cleanup, function]
doc2 → [redux, store, action, reducer, dispatch]
doc3 → [react, component, render, hook, state]
```

**Problem:** To answer "which documents contain the term 'hook'?", you'd have to scan every document's term list — exactly the linear scan we're trying to avoid.

### 2.2 Inverted Index

An **inverted index** flips this: it maps term → list of documents containing that term (a "posting list").

```
Inverted Index:
"react"     → [doc1, doc3]
"hook"      → [doc1, doc3]
"useeffect" → [doc1]
"cleanup"   → [doc1]
"function"  → [doc1]
"redux"     → [doc2]
"store"     → [doc2]
"action"    → [doc2]
"reducer"   → [doc2]
"dispatch"  → [doc2]
"component" → [doc3]
"render"    → [doc3]
"state"     → [doc3]
```

Now, answering "which documents contain 'hook'?" is a single dictionary/hash-map lookup — O(1) average case to find the posting list, then O(k) to read it, where k is the number of matching documents (which is what you actually want to return anyway).

**This inversion is the single most important idea in classical information retrieval.** Everything else in this document (positional data, compression, scoring) is refinement on top of this basic structure.

---

## 3. Posting Lists — What They Actually Contain

A naive posting list is just a list of document IDs. A useful one carries more information needed for ranking and phrase queries:

```
"hook" → [
  { docId: "doc1", termFreq: 3, positions: [12, 45, 78] },
  { docId: "doc3", termFreq: 1, positions: [22] }
]
```

| Field           | Purpose                                                                                                   |
| --------------- | --------------------------------------------------------------------------------------------------------- |
| `docId`         | Which document contains this term                                                                         |
| `termFreq` (TF) | How many times the term appears in this document — feeds directly into TF-IDF/BM25 scoring (`RANKING.md`) |
| `positions`     | Word-offset positions within the document — enables **phrase queries** (see Section 5)                    |

### Document Frequency (DF)

Alongside each term's posting list, we store **document frequency** — the _number of documents_ containing the term (i.e., `postingList.length`), which is used to compute IDF (`RANKING.md`). This is typically stored as metadata on the term entry itself, not recomputed by scanning the posting list on every query.

```
"hook" → {
  documentFrequency: 2,
  postings: [
    { docId: "doc1", termFreq: 3, positions: [12, 45, 78] },
    { docId: "doc3", termFreq: 1, positions: [22] }
  ]
}
```

---

## 4. Document IDs

Every document needs a stable, unique identifier used throughout the index (rather than storing the full URL repeatedly in every posting list entry, which would waste space).

**Approach:** Use MongoDB's native `_id` (ObjectId) from the `documents` collection as the canonical document ID referenced throughout the inverted index. A separate `documents` collection stores the actual metadata (URL, title, source type, last-crawled date) keyed by this same ID — the inverted index only ever stores the ID, never duplicates the full document data.

---

## 5. Positional Index & Phrase Queries

Storing term positions (Section 3) enables answering **phrase queries** — e.g., a user searching `"cleanup function"` as an exact phrase, not just documents containing both words anywhere.

**Algorithm (intersection with position adjacency check):**

1. Look up posting lists for `"cleanup"` and `"function"`.
2. Find documents present in **both** posting lists (standard intersection, like a boolean AND).
3. For each such document, check whether `"cleanup"`'s position list contains a value `p` such that `"function"`'s position list contains `p + 1` (i.e., they appear consecutively).

```
"cleanup"  → doc1: positions [40]
"function" → doc1: positions [41]

40 + 1 == 41 → phrase "cleanup function" confirmed in doc1
```

This is a real, implementable algorithm worth coding from scratch (Phase 1–2), not just a concept to describe — it's a strong, concrete interview demonstration ("I can show you the exact merge-intersection algorithm I wrote").

---

## 6. Index Compression (Concept-Level, for This Project's Scale)

At web scale, posting lists for common terms can contain millions of entries, and compression (delta-encoding document IDs, variable-byte encoding, gap encoding) becomes essential for both storage and query speed.

**At this project's scale (thousands–tens of thousands of documents), full compression schemes are not required for correctness or acceptable performance** — but understanding them is valuable interview knowledge, so they're documented here conceptually even though not implemented.

| Technique                                  | Idea                                                                                             | Why It Helps at Scale                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| **Delta encoding**                         | Store gaps between sorted document IDs instead of absolute IDs (e.g., `[2, 5, 9]` → `[2, 3, 4]`) | Gaps are smaller numbers, compress better |
| **Variable byte encoding**                 | Use fewer bytes for smaller numbers                                                              | Reduces posting list size on disk         |
| **Front coding** (for the term dictionary) | Store only the differing suffix between alphabetically adjacent terms                            | Reduces dictionary storage size           |

**Decision for this project:** Not implemented — documented as a "Future Improvements" item with clear reasoning: at 10,000–50,000 documents, uncompressed posting lists stored as MongoDB documents remain fast and simple, and implementing compression now would add complexity disproportionate to any measurable benefit at this scale. This is itself a legitimate engineering judgment call worth stating plainly in an interview, rather than compressing prematurely to "look more sophisticated."

---

## 7. Storage Design (MongoDB-Backed)

```
Collection: inverted_index
{
  _id: "hook",                          // the term itself as the document key
  documentFrequency: 2,
  postings: [
    { docId: ObjectId("..."), termFreq: 3, positions: [12, 45, 78] },
    { docId: ObjectId("..."), termFreq: 1, positions: [22] }
  ]
}
```

**Index on `_id`** (the term) gives O(1)-equivalent term lookup via MongoDB's native `_id` index — this is the practical mechanism providing the "dictionary lookup" behavior described in Section 2.2. No custom hash map needs to be built in application memory for Phase 1 (though an in-memory cache layer, e.g., a Node.js `Map`, is a reasonable Phase 2 optimization for frequently queried terms — see Future Improvements).

---

## 8. Updating & Deleting the Index

### 8.1 Adding a New Document

For each unique term in the new document's token stream:

1. Look up the term's index entry (or create if it doesn't exist).
2. Append a new posting `{ docId, termFreq, positions }`.
3. Increment `documentFrequency`.

### 8.2 Recrawled/Updated Document

If a document is recrawled and its content changed (detected via content hash, see `CRAWLER.md` §2.4):

1. Remove all existing postings referencing this `docId` from every term it previously contributed to (requires either scanning the old token list stored alongside the document, or a document → term-list lookup for efficient removal — store this alongside the `documents` collection entry).
2. Re-run the addition process (Section 8.1) with the new content.

### 8.3 Deletion

If a document is removed from the corpus (e.g., a crawled page returns 404 on recrawl):

1. For every term the document previously contributed to, remove its posting entry and decrement `documentFrequency`.
2. If a term's posting list becomes empty, remove the term entirely from the index.

**This "old term list per document" bookkeeping is essential** — without storing which terms a document contributed at index time, efficient update/delete would require scanning the entire index. Store this as a `terms: [...]` array on the `documents` collection record itself.

### 8.4 Incremental Indexing

Because updates/deletions are handled per-document (Sections 8.2–8.3) rather than requiring a full index rebuild, the system supports **incremental indexing** naturally — a core Phase 1–2 requirement (`PRD.md` FR-3.3).

---

## 9. Build vs. Buy — Revisited With Full Technical Grounding

This expands on `SYSTEM_ARCHITECTURE.md` Decision #4 with the algorithmic detail now established above.

| Approach                      | What It Actually Gives You                                                                       | What You'd Be Able to Explain in an Interview                                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Elasticsearch**             | Production-grade, distributed, compressed, battle-tested inverted index (built on Apache Lucene) | "I configured Elasticsearch and it handled ranking for me" — true, but shallow                                                                                          |
| **Lunr.js**                   | Lightweight, in-process full-text search library with its own inverted index implementation      | Better than Elasticsearch for learning value (you can read its source), but you still didn't build it                                                                   |
| **FlexSearch**                | High-performance JS full-text search library, highly optimized                                   | Similar trade-off to Lunr.js — great library, but using it doesn't teach you the internals                                                                              |
| **Hand-built (this project)** | Slower, less feature-complete, but every line is yours                                           | "Here's my posting list structure, here's my phrase-query intersection algorithm, here's why I chose not to implement compression yet" — deep, defensible, demonstrable |

**Recommended Choice for This Project:** Hand-built, for the reasons established in `SYSTEM_ARCHITECTURE.md` Decision #4 and reinforced here: the algorithmic content of this document (posting lists, phrase-query intersection, incremental updates) is _exactly_ the material that separates a real IR project from a search-bar CRUD app. Elasticsearch is documented as the honest production-path alternative — you should be able to say precisely what it would replace and why it's better at real scale (built-in compression, distributed sharding, mature relevance tuning, fuzzy matching) without pretending your hand-built version matches it.

---

## Recommended Tools

| Tool                            | Purpose                                                        | Why                                                                                                    | Should We Use?                                        |
| ------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| MongoDB                         | Backing store for `inverted_index` and `documents` collections | Already justified in `TECH_STACK.md`; native `_id` indexing gives fast term lookup without extra infra | ✅ Yes                                                |
| Node.js `Map` (in-memory cache) | Optional cache for hot/frequent terms                          | Avoids repeated DB round-trips for common queries                                                      | ⚠️ Phase 2 optimization                               |
| Elasticsearch                   | Production-grade alternative                                   | Documented, not used — see Section 9                                                                   | ❌ Not for this project (documented alternative only) |

## Recommended Libraries

- No external indexing library used — this module is intentionally hand-built (Section 9).
- `mongoose` for the `inverted_index` and `documents` schema/model definitions (storage layer only, not the IR logic itself).

## Recommended Folder Structure

```
services/indexer/
├── src/
│   ├── invertedIndex/
│   │   ├── addDocument.js        # Section 8.1
│   │   ├── updateDocument.js      # Section 8.2
│   │   ├── deleteDocument.js       # Section 8.3
│   │   └── phraseQuery.js          # Section 5 — position intersection algorithm
│   ├── models/
│   │   ├── IndexTerm.js             # Mongoose schema for inverted_index
│   │   └── Document.js               # Mongoose schema for documents (incl. terms: [] bookkeeping list)
│   └── index.js
└── tests/
    ├── addDocument.test.js
    ├── phraseQuery.test.js
    └── deleteDocument.test.js
```

## Best Practices

- Always store the "which terms did this document contribute" list on the document record itself — without it, updates/deletes require a full index scan.
- Test the phrase-query intersection algorithm with hand-crafted edge cases (adjacent terms, non-adjacent terms, terms appearing multiple times in one document) before trusting it on real crawled data.
- Keep document frequency (`documentFrequency`) updated atomically alongside posting list changes — a mismatch here silently corrupts IDF/BM25 scoring downstream.

## Common Mistakes

- Building a forward index and calling it a search index (a common beginner mistake — it doesn't give you fast term lookup).
- Forgetting to update `documentFrequency` when postings are added/removed, causing ranking scores to silently drift from reality over time.
- Not storing position data, then discovering phrase queries are needed later and having to reprocess every document.
- Rebuilding the entire index from scratch on every crawl instead of supporting incremental updates.

## Learning Resources

- _Introduction to Information Retrieval_ (Manning, Raghavan, Schütze), Chapters 1–2 and 5 (index construction and compression) — the canonical reference for everything in this document.
- Apache Lucene's index file format documentation — useful for understanding what a production-grade version of this looks like, even though we're not using Lucene directly.
- MongoDB indexing documentation — for understanding how `_id`-based lookups are physically implemented underneath your inverted index storage.

## Future Improvements

- Implement delta/variable-byte compression once index size becomes large enough to measure a real storage/performance benefit.
- Add an in-memory LRU cache layer for the most frequently queried terms.
- Support wildcard/prefix queries via a trie-based term dictionary structure (a genuinely interesting DSA extension).

## Interview Questions

1. "Explain why an inverted index is faster than a forward index for search, with a concrete example."
2. "Walk me through your phrase-query algorithm step by step."
3. "What happens in your system when a crawled page is updated — walk me through the index update path."
4. "Why didn't you implement posting list compression, and when would you need to?"
5. "What information do you store per posting, and why is each field there?"
6. "If Elasticsearch does all of this for you, why did you build it yourself?"
