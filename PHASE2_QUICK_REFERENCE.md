# Phase 2 — Quick Reference Card

## Run Tests

```bash
# Full Phase 2 test suite
node scripts/testPhase2.js

# Compare TF-IDF vs BM25 vs Combined
node scripts/compareRankingStrategies.js
```

---

## Core Modules (New)

| Module                           | Exports                    | Key Function                             |
| -------------------------------- | -------------------------- | ---------------------------------------- |
| `src/ranking/bm25.js`            | `scoreDocumentsBM25()`     | BM25 scoring (k1, b tunable)             |
| `src/ranking/sourceAuthority.js` | `getAuthorityWeight()`     | Authority tier mapping                   |
| `src/ranking/freshness.js`       | `computeFreshnessBoost()`  | Time-decay freshness                     |
| `src/ranking/combinedScorer.js`  | `scoreDocumentsCombined()` | Orchestrate all signals                  |
| `src/ranking/evaluation.js`      | `runFullEvaluation()`      | Evaluation metrics (P@K, R@K, MRR, nDCG) |

---

## Authority Tiers

```javascript
official_docs:       2.5x   // MDN, React, Node.js
engineering_blog:    1.8x
tech_documentation: 1.7x
guide:               1.4x
learning_resource:   1.3x
tutorial:            1.3x
blog:                1.0x   // baseline
```

---

## BM25 Parameters

```
k1 = 1.5  (default)   → Controls TF saturation
            1.2 = aggressive saturation (fresh content needs strong signals)
            2.0 = linear TF (old IR, repeating matters more)

b = 0.75  (default)   → Controls length normalization
            0.5 = shorter docs get big boost (long docs penalized)
            1.0 = strict length normalization (pure avgdl)
```

---

## Freshness Configuration

```javascript
halfLifeDays: 180; // Docs this old get 50% boost
maxBoost: 1.3; // Fresh docs boost up to 30%
minBoost: 0.7; // Old docs never below 70%
```

---

## Usage Example

```javascript
import search from "./src/search/search.js";

// Default: BM25 + authority + freshness
const results = search("react hooks", indexBundle);

// Custom tuning
import scoreDocumentsCombined from "./src/ranking/combinedScorer.js";

const results = scoreDocumentsCombined({
  queryTerms: ["react", "hooks"],
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
  config: {
    useBaseRanking: true,
    baseRankingK1: 1.2,
    baseRankingB: 0.75,
    useAuthorityWeighting: true,
    authorityWeight: 1.0,
    useFreshnessBoost: true,
    freshnessWeight: 1.0,
  },
});
```

---

## A/B Test: Phase 1 vs Phase 2

```javascript
import search, { scoreDocumentsTFIDF } from "./src/search/search.js";

const phase1 = search(query, indexBundle, scoreDocumentsTFIDF); // TF-IDF
const phase2 = search(query, indexBundle); // BM25 + signals
```

---

## Evaluation Metrics

| Metric       | Good | Interpretation                        |
| ------------ | ---- | ------------------------------------- |
| Precision@10 | 0.7+ | 70%+ of top-10 are relevant           |
| Recall@10    | 0.8+ | 80%+ of known relevant docs in top-10 |
| MRR          | 0.8+ | First relevant result in top 1-2      |
| nDCG@10      | 0.7+ | Ranking matches relevance grades well |

---

## Troubleshooting

**Scores too high (>50)?**  
→ Reduce signal weights: `authorityWeight: 0.5, freshnessWeight: 0.5`

**Old docs dominate?**  
→ Enable freshness: `useFreshnessBoost: true`, or decrease `halfLifeDays`

**Non-official sources never rank?**  
→ Reduce authority weights: change `AUTHORITY_WEIGHTS['official_docs']` from 2.5 to 1.5

**Eval metrics all zeros?**  
→ Check `docId` in eval set matches actual index IDs

---

## Key Test Results

| Comparison             | TF-IDF   | BM25   | Combined |
| ---------------------- | -------- | ------ | -------- |
| Query: "array methods" | 0.1258   | 4.7049 | 11.9382  |
| Improvement            | baseline | +37x   | +95x     |

---

## Files to Understand

1. **Start here:** [docx/PHASE2_IMPLEMENTATION_GUIDE.md](docx/PHASE2_IMPLEMENTATION_GUIDE.md)
2. **Deep dive:** [docx/RANKING.md](docx/RANKING.md) (BM25 mathematics)
3. **Code examples:** [scripts/testPhase2.js](scripts/testPhase2.js)
4. **API reference:** Each module has docstrings

---

## Next: Phase 3

- Recommendation engine (related searches, related docs)
- Query co-occurrence analysis
- Content similarity (TF-IDF vectors)

No breaking changes to Phase 2 code.
