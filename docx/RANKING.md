# Ranking
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `INDEXING.md`, `SYSTEM_ARCHITECTURE.md` (Decision #4), `TESTING.md`

---

## 1. Why Ranking Matters More Than Retrieval

The inverted index (`INDEXING.md`) answers "which documents contain these terms?" — that's **retrieval**. It says nothing about **which of those matching documents the user actually wants first**. A query for `"react hooks"` might match 200 documents; showing them in arbitrary order (e.g., insertion order) makes the search engine useless even though retrieval technically "worked."

Ranking is the layer that makes a search engine *good* rather than merely *functional* — and it's the layer where this project's algorithmic depth is most visible and most interview-relevant.

---

## 2. Term Frequency (TF)

**Definition:** How many times a term appears in a document, relative to the document's length (to avoid unfairly favoring long documents that repeat words often).

**Raw term frequency:**
```
tf(t, d) = count of term t in document d
```

**Normalized (to prevent bias toward long documents):**
```
tf(t, d) = count(t, d) / total_terms(d)
```

**Worked example:**
Document d1 (100 total terms) contains the term "hook" 5 times.
```
tf("hook", d1) = 5 / 100 = 0.05
```

**Intuition:** A document mentioning "hook" 5 times is likely more focused on hooks than one mentioning it once — but this alone isn't enough, because common words like "the" would score high everywhere. That's what IDF corrects for.

---

## 3. Inverse Document Frequency (IDF)

**Definition:** A measure of how *informative* a term is, based on how rare it is across the whole corpus. Common words (appearing in nearly every document) get a low IDF; rare, distinctive words get a high IDF.

```
idf(t) = log( N / df(t) )
```
Where:
- `N` = total number of documents in the corpus
- `df(t)` = document frequency of term t (number of documents containing it) — this is exactly the `documentFrequency` field stored in the inverted index (`INDEXING.md` §3).

**Worked example:**
Corpus has `N = 10,000` documents. The term "the" appears in 9,800 of them; the term "useeffect" appears in 40 of them.

```
idf("the")       = log(10,000 / 9,800) = log(1.02)  ≈ 0.02   → very low weight
idf("useeffect") = log(10,000 / 40)    = log(250)    ≈ 5.52  → high weight
```

This confirms the intuition: "the" is nearly worthless as a search signal (appears everywhere), while "useeffect" is highly discriminative (appears in a focused subset of documents) — exactly the property a ranking function should reward.

---

## 4. TF-IDF — Combining Both Signals

```
tfidf(t, d) = tf(t, d) × idf(t)
```

**Document scoring for a multi-term query:** sum the TF-IDF scores of each query term present in the document.
```
score(q, d) = Σ tfidf(t, d)   for each term t in query q
```

**Worked example — full query scoring:**

Query: `"react hook"` → terms after processing (`TEXT_PROCESSING.md`): `["react", "hook"]`

| Term | tf(t, d1) | idf(t) | tfidf(t, d1) |
|---|---|---|---|
| react | 0.03 | 2.1 | 0.063 |
| hook | 0.05 | 5.5 | 0.275 |

```
score("react hook", d1) = 0.063 + 0.275 = 0.338
```

This is computed for every candidate document (documents appearing in the posting lists of at least one query term), and documents are sorted descending by score.

**This is Phase 1's baseline ranking function** (`PRD.md` FR-4.1) — fully hand-computable, fully explainable, and a legitimate, real scoring algorithm despite being simpler than BM25.

---

## 5. BM25 — The Phase 2 Upgrade

TF-IDF has two known weaknesses that BM25 (Best Matching 25, developed for the Okapi retrieval system in the 1990s, still the industry-standard baseline — used inside Elasticsearch/Lucene's default similarity module) directly addresses:

1. **TF saturation:** Raw/normalized TF grows roughly linearly — a term appearing 20 times isn't necessarily 20x as relevant as one appearing once; relevance should saturate.
2. **Document length normalization:** TF-IDF's simple length normalization doesn't account well for corpus-wide average document length.

### 5.1 The BM25 Formula

```
                    tf(t,d) × (k1 + 1)
BM25(t,d) = idf(t) × ─────────────────────────────────────
                    tf(t,d) + k1 × (1 - b + b × |d|/avgdl)
```

Where:
- `tf(t,d)` = raw term frequency of t in d
- `idf(t)` = BM25's IDF variant (see below — slightly different formula than classic IDF, to avoid negative values for very common terms)
- `|d|` = length of document d (number of terms)
- `avgdl` = average document length across the corpus
- `k1` = tuning parameter controlling term-frequency saturation (typical default: **1.2–2.0**)
- `b` = tuning parameter controlling how much document-length normalization matters (typical default: **0.75**)

**BM25's IDF variant:**
```
idf(t) = log( (N - df(t) + 0.5) / (df(t) + 0.5) + 1 )
```
This avoids the classic IDF formula going negative for extremely common terms (a known edge case in some TF-IDF implementations).

### 5.2 What `k1` and `b` Actually Control (Know This Cold)

| Parameter | Effect at low value | Effect at high value | Chosen default |
|---|---|---|---|
| `k1` | Term frequency saturates quickly — repeating a term barely helps after the first couple occurrences | Term frequency contributes more linearly, closer to raw TF-IDF behavior | `1.5` (industry-common default) |
| `b` | Document length is ignored entirely (`b=0` disables length normalization) | Long documents are penalized more heavily relative to the corpus average | `0.75` (industry-common default) |

**Worked example — TF saturation effect:**

With `k1 = 1.5`, compare a term appearing 1 time vs. 10 times in an average-length document (`|d| = avgdl`, so the length-normalization term simplifies to 1):

```
tf=1:  (1 × 2.5) / (1 + 1.5)  = 2.5 / 2.5  = 1.0
tf=10: (10 × 2.5) / (10 + 1.5) = 25 / 11.5 = 2.17
```

Notice: going from 1→10 occurrences only roughly doubles the score (not 10x, as raw TF would suggest) — this is the saturation effect in action, and it's exactly why BM25 handles keyword-stuffed documents more gracefully than plain TF-IDF.

### 5.3 Why BM25 Over TF-IDF for This Project

| Aspect | TF-IDF | BM25 |
|---|---|---|
| TF handling | Linear (or simple normalized) | Saturating (diminishing returns) |
| Length normalization | Simple (or none) | Tunable via `b`, corpus-aware (`avgdl`) |
| Industry adoption | Foundational/legacy baseline | Current industry-standard default (Elasticsearch/Lucene use it as default similarity) |
| Implementation complexity | Lower | Slightly higher (2 tuning params, avgdl computation) |
| Interview value | Good to know | **Expected** to know at product companies — a very commonly asked topic |

**Recommended Choice for This Project:** Implement TF-IDF first (Phase 1, simpler, get retrieval working end-to-end), then upgrade to BM25 (Phase 2) — and **keep both implementations in the codebase**, with a documented before/after Precision@10 comparison (see Section 8). This before/after comparison is one of the strongest pieces of evidence you can show that the improvement is real, not just claimed.

---

## 6. Additional Ranking Signals (Beyond Pure Text Relevance)

Pure BM25 only measures term-based textual relevance. This project's core differentiator — searching only *trusted* sources — should be reflected in ranking itself, not just in what gets crawled.

### 6.1 Source Authority Weighting

```
finalScore(q, d) = BM25(q, d) × sourceWeight(d)
```

| Source Type | Weight | Reasoning |
|---|---|---|
| Official Documentation (React, MDN, Node.js, etc.) | 1.5 | Highest trust — authoritative, maintained by the project itself |
| Recognized Engineering Blogs (Netflix, Stripe, AWS, etc.) | 1.2 | High trust — written by practicing engineers, but not the canonical source |
| Educational Platforms (GeeksForGeeks, freeCodeCamp, etc.) | 1.0 | Baseline trust — useful but more variable in depth/accuracy |

These weights are configuration, not hardcoded constants — stored in a `sourceWeights.json` config, making them tunable without code changes (and giving you a natural "here's how I'd A/B test this" interview talking point).

### 6.2 Freshness Signal

```
freshnessMultiplier(d) = 1 + decayFactor × max(0, 1 - daysSinceUpdate(d) / freshnessWindow)
```

A simple linear decay: documents updated very recently get a small boost; the boost fades to zero after a configurable window (e.g., 180 days). Freshness matters more for engineering blog posts (which document version-specific behavior) than for stable API references — so `freshnessWindow` can also be source-type-dependent (documented as a future refinement).

### 6.3 PageRank Basics (Conceptual — Not Implemented)

**What it is:** PageRank models a document's importance based on the link structure of the web — a page is important if many important pages link to it (originally developed by Larry Page and Sergey Brin at Google).

```
PR(p) = (1-d)/N + d × Σ ( PR(pi) / L(pi) )   for each page pi linking to p
```
Where `d` is a damping factor (typically 0.85), and `L(pi)` is the number of outbound links from page pi.

**Why not implemented here:** PageRank requires a rich, dense link graph across the crawled corpus to be meaningful. This project's whitelisted, curated domain set has a much sparser and less representative link structure than the open web — computing PageRank over it would produce a noisy, low-signal metric disproportionate to the implementation effort. **Documented as a conceptual understanding item** (you should be able to explain the algorithm and its intuition in an interview) rather than a built feature — an honest scoping decision, not a gap in knowledge.

### 6.4 Hybrid Ranking Formula (Phase 2 Final Form)

```
finalScore(q, d) = BM25(q, d) × sourceWeight(d) × freshnessMultiplier(d)
```

This multiplicative combination is simple, explainable, and tunable — each factor can be reasoned about independently, which matters both for debugging (you can isolate which signal is driving a surprising result) and for interview explainability.

---

## 7. Hybrid Search — A Preview of Phase 4

Once semantic embeddings are introduced (`AI_EXTENSION.md`), "hybrid ranking" takes on a second meaning: combining **lexical** score (BM25) with **semantic** score (cosine similarity over embeddings), typically via a weighted sum or Reciprocal Rank Fusion (RRF):

```
hybridScore(q, d) = α × BM25_normalized(q, d) + (1 - α) × semanticSimilarity(q, d)
```

This is documented here for continuity but implemented in Phase 4 — see `AI_EXTENSION.md`.

---

## 8. Evaluating Ranking Quality — Precision@K

**Why this matters:** Without measurement, "BM25 is better than TF-IDF" is just an assertion. This project uses a lightweight, manual evaluation methodology appropriate for a solo/student project without live user click data.

**Method:**
1. Define a fixed set of ~20 representative queries (e.g., "react useeffect cleanup", "docker compose networking", "redis expiry").
2. For each query, manually judge the top 10 results as relevant/not relevant (binary judgment, done by you, documented as a known limitation — single-judge, not crowd-validated).
3. Compute:
```
Precision@10 = (number of relevant results in top 10) / 10
```
4. Average Precision@10 across all 20 queries → a single comparable number.
5. Run this evaluation **before** BM25 (on TF-IDF) and **after** (on BM25), with the same 20 queries, and report both numbers side-by-side.

This produces a genuine, defensible artifact: *"My average Precision@10 went from 0.58 with TF-IDF to 0.74 with BM25 on my fixed 20-query evaluation set."* That single sentence, backed by a real methodology, is worth more in an interview than any amount of architecture diagramming.

---

## Recommended Tools

| Tool | Purpose | Should We Use? |
|---|---|---|
| Hand-written JS scoring functions | TF-IDF, BM25 implementation | ✅ Yes — this is the core learning artifact |
| Elasticsearch's built-in BM25 similarity | Production alternative | ❌ Not used, documented as the production-path comparison |
| Spreadsheet or simple script | Track Precision@10 evaluation results across query set | ✅ Yes — simple, effective, produces a citable artifact |

## Recommended Libraries

- No external ranking library — hand-built per `SYSTEM_ARCHITECTURE.md` Decision #4.
- Plain JS `Math.log` for IDF computation — no library needed.

## Recommended Folder Structure

```
services/ranking/
├── src/
│   ├── tfidf.js
│   ├── bm25.js
│   ├── sourceWeights.json
│   ├── freshness.js
│   └── combineScores.js
├── evaluation/
│   ├── queries.json          # Fixed 20-query evaluation set
│   ├── evaluate.js            # Computes Precision@10
│   └── results/
│       ├── tfidf-results.md
│       └── bm25-results.md
└── tests/
    ├── tfidf.test.js
    └── bm25.test.js
```

## Best Practices

- Keep `k1` and `b` as configurable constants, not magic numbers buried in the scoring function — makes tuning and explaining them trivial.
- Always run the Precision@10 evaluation on the *same* fixed query set before and after a ranking change — comparing different query sets invalidates the comparison.
- Keep TF-IDF implementation in the codebase even after BM25 ships — the before/after comparison is a resume asset, don't delete the evidence.

## Common Mistakes

- Claiming BM25 is "better" without measuring it on your own data.
- Hardcoding `k1=1.5, b=0.75` without understanding what they control — you should be able to describe the effect of changing either one from memory.
- Applying source weighting multiplicatively in a way that lets a low BM25 score with a high source weight outrank a highly relevant document from a lower-weighted source — worth sanity-checking with real query examples, not just trusting the formula.
- Implementing PageRank "because real search engines use it" without a link graph dense enough to make it meaningful — know when a textbook technique doesn't fit your actual data.

## Learning Resources

- *Introduction to Information Retrieval* (Manning, Raghavan, Schütze), Chapter 6 (scoring, term weighting) and the BM25 appendix — canonical, precise coverage of everything in this document.
- Original BM25 papers (Robertson & Sparck Jones, Okapi at TREC) — for deeper historical/mathematical grounding if you want to go further than this document.
- Elasticsearch's documentation on its default "BM25" similarity module — useful for confirming your implementation matches the industry-standard formula.

## Future Improvements

- Learning-to-rank: train a model (e.g., gradient-boosted trees) on click-through data once enough query logs exist, to replace hand-tuned weights with learned ones.
- Per-source-type freshness windows (already noted in Section 6.2).
- A/B testing framework to validate ranking changes against real usage rather than only manual Precision@K.

## Interview Questions

1. "Derive the BM25 formula and explain what each term does."
2. "Why does BM25 saturate term frequency, and why is that a better model of relevance than raw counts?"
3. "How did you measure that BM25 actually improved your search results?"
4. "How do you combine textual relevance with your 'trusted source' signal without one completely dominating the other?"
5. "Why didn't you implement PageRank, given it's a well-known algorithm?"
6. "What would `b=0` mean for your ranking function, concretely?"
