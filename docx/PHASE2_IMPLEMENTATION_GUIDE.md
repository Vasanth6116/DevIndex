`# Phase 2 Implementation Guide

## Quick Start

### 1. Run Phase 2 Tests

Verify all components work:

```bash
node scripts/testPhase2.js
```

Expected output includes:

- ✅ BM25 IDF computation
- ✅ BM25 vs TF-IDF ranking comparison
- ✅ Authority weighting applied
- ✅ Freshness signal computed
- ✅ Combined scorer orchestrating all signals
- ✅ Evaluation metrics on sample queries

### 2. Compare Ranking Strategies

See TF-IDF vs BM25 vs Combined side-by-side:

```bash
node scripts/compareRankingStrategies.js
```

This shows ranking changes for 5 sample queries across all three strategies.

### 3. Use New Ranking in Your Code

**Phase 2 Default (replaces Phase 1):**

```javascript
import search from "./src/search/search.js";

const results = search("react hooks", indexBundle);
// Uses BM25 + authority + freshness by default
```

**A/B Test: TF-IDF vs BM25 vs Combined:**

```javascript
import search, { scoreDocumentsTFIDF } from "./src/search/search.js";
import { scoreDocumentsBM25 } from "./src/ranking/bm25.js";
import scoreDocumentsCombined from "./src/ranking/combinedScorer.js";

// Phase 1 baseline
const phase1 = search(query, indexBundle, scoreDocumentsTFIDF);

// Phase 2 variant 1: BM25 only
const bm25Only = search(query, indexBundle, scoreDocumentsBM25);

// Phase 2 variant 2: BM25 + all signals
const phase2 = search(query, indexBundle, scoreDocumentsCombined);
```

---

## Module Reference

### `src/ranking/bm25.js`

**Exports:**

```javascript
computeBM25IDF(df, totalDocuments)  // IDF for a single term
scoreDocumentsBM25({ ... })         // Score all documents
```

**Usage:**

```javascript
import { scoreDocumentsBM25 } from "./src/ranking/bm25.js";

const scores = scoreDocumentsBM25({
  queryTerms: ["react", "hooks"],
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  k1: 1.5, // default: controls TF saturation
  b: 0.75, // default: controls length normalization
});

// scores = [
//   { docId: 'doc1', score: 9.83 },
//   { docId: 'doc2', score: 2.45 },
//   ...
// ]
```

**Tuning BM25 Parameters:**

- Increase `k1` (1.2 → 2.0) if: you want term repetition to matter more
- Decrease `k1` (1.5 → 1.2) if: keyword-stuffed documents are ranking too high
- Increase `b` (0.75 → 0.9) if: long documents are ranking too high
- Decrease `b` (0.75 → 0.5) if: you want to ignore document length differences

---

### `src/ranking/sourceAuthority.js`

**Exports:**

```javascript
getAuthorityWeight(sourceType); // Get weight for single document
applyAuthorityWeighting(rankedDocs); // Apply to entire ranking
analyzeSourceDistribution(docs); // Stats on source types
```

**Authority Tiers:**

```javascript
'official_docs':         2.5x   // MDN, React, Node.js
'engineering_blog':      1.8x   // Technical blogs
'tutorial':              1.3x   // Learning resources
'blog':                  1.0x   // Generic (baseline)
```

**Usage:**

```javascript
import {
  getAuthorityWeight,
  applyAuthorityWeighting,
} from "./src/ranking/sourceAuthority.js";

const weight = getAuthorityWeight("official_docs"); // 2.5

const boostedResults = applyAuthorityWeighting(bm25Results);
// Each result now has: score, authorityWeight, scoreBeforeAuthority
```

**Customizing Authority Weights:**

Edit `src/ranking/sourceAuthority.js` and update `AUTHORITY_WEIGHTS`:

```javascript
export const AUTHORITY_WEIGHTS = {
  official_docs: 3.0, // Increased from 2.5
  engineering_blog: 1.5, // Decreased from 1.8
  // ... rest
};
```

---

### `src/ranking/freshness.js`

**Exports:**

```javascript
computeFreshnessBoost(doc, config); // Freshness multiplier for one doc
applyFreshnessBoost(rankedDocs, config); // Apply to entire ranking
analyzeFreshnessDistribution(docs); // Stats on document age
```

**Configuration:**

```javascript
export const FRESHNESS_CONFIG = {
  halfLifeDays: 180, // Docs this old get 50% boost
  maxBoost: 1.3, // Fresh docs boost up to 30%
  minBoost: 0.7, // Old docs never penalized below 70%
  referenceDate: null, // Null = use current date
};
```

**Usage:**

```javascript
import {
  computeFreshnessBoost,
  applyFreshnessBoost,
} from "./src/ranking/freshness.js";

// Compute boost for a single document
const boost = computeFreshnessBoost({
  crawledAt: "2026-08-14T00:00:00Z",
  publishedAt: "2026-06-01T00:00:00Z", // Optional
});
// Returns: freshness multiplier (0.7 to 1.3)

// Apply to all results
const boostedResults = applyFreshnessBoost(bm25Results);
// Each result now has: score, freshnessBoost, scoreBeforeFreshness
```

**Tuning Freshness Parameters:**

If content is very stable (e.g., mathematical algorithms), increase half-life:

```javascript
const config = {
  halfLifeDays: 365, // Older content stays relevant longer
  maxBoost: 1.1, // Smaller boost overall
};
```

If content changes rapidly (e.g., JavaScript frameworks), decrease half-life:

```javascript
const config = {
  halfLifeDays: 90, // Content ages out faster
  maxBoost: 1.5, // Larger boost for fresh content
};
```

---

### `src/ranking/combinedScorer.js`

**Main Export:**

```javascript
scoreDocumentsCombined({ ... })          // Score with all signals
scoreDocumentsBaselineOnly({ ... })      // BM25 only (no authority/freshness)
scoreDocumentsWithAuthority({ ... })     // BM25 + authority (no freshness)
```

**Configuration:**

```javascript
export const COMBINED_SCORER_CONFIG = {
  useBaseRanking: true, // Use BM25
  baseRankingK1: 1.5, // BM25 k1 parameter
  baseRankingB: 0.75, // BM25 b parameter

  useAuthorityWeighting: true,
  authorityWeight: 1.0, // Multiplier (0.0-3.0) for authority signal strength

  useFreshnessBoost: true,
  freshnessWeight: 1.0, // Multiplier (0.0-2.0) for freshness signal strength
};
```

**Usage:**

```javascript
import scoreDocumentsCombined, {
  COMBINED_SCORER_CONFIG,
} from "./src/ranking/combinedScorer.js";

// Use defaults (all signals enabled)
const results = scoreDocumentsCombined({
  queryTerms: ["react", "hooks"],
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
});

// Customize signal weights
const customResults = scoreDocumentsCombined({
  queryTerms: ["react", "hooks"],
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
  config: {
    useBaseRanking: true,
    baseRankingK1: 1.2, // Tune BM25 for less TF saturation
    baseRankingB: 0.75,
    useAuthorityWeighting: true,
    authorityWeight: 0.5, // Tone down authority (50% strength)
    useFreshnessBoost: false, // Disable freshness for stable content
  },
});

// Each result includes signal breakdown
console.log(results[0].signals);
// { base: 4.705, authority: 2.50x, freshness: 1.01x }
```

---

### `src/ranking/evaluation.js`

**Exports:**

```javascript
precisionAtK(rankedDocIds, relevantDocs, k); // Precision@K metric
recallAtK(rankedDocIds, relevantDocs, k); // Recall@K metric
meanReciprocalRank(rankedDocIds, relevantDocs); // MRR metric
nDCG(rankedDocIds, relevantDocs, k); // nDCG metric
evaluateQuery({ query, results, k }); // Single query evaluation
runFullEvaluation(evalSet, rankingFn, indexBundle, k); // Full evaluation
printEvaluationResults(evalResults); // Pretty print results
EXAMPLE_EVAL_SET; // Example evaluation set
```

**Building Your Eval Set:**

```javascript
export const MY_EVAL_SET = [
  {
    query: "javascript promises async await",
    relevant: [
      { docId: "my-doc-1", relevanceScore: 2 }, // Highly relevant
      { docId: "my-doc-3", relevanceScore: 1 }, // Somewhat relevant
    ],
    reasoning:
      "my-doc-1 is the main async/await tutorial. my-doc-3 mentions promises.",
  },
  // ... more queries
];
```

**Running Evaluation:**

```javascript
import {
  runFullEvaluation,
  printEvaluationResults,
} from "./src/ranking/evaluation.js";
import search from "./src/search/search.js";

// Create a simple wrapper for your ranking function
function rankingWrapper(query) {
  const queryTerms = pipeline(query).map((t) => t.value);
  return scoreDocumentsCombined({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
    documents,
  });
}

const evalResults = runFullEvaluation(
  MY_EVAL_SET,
  rankingWrapper,
  indexBundle,
  (k = 10),
);

printEvaluationResults(evalResults);
```

**Interpreting Metrics:**

| Metric       | Good Value | Interpretation                                                |
| ------------ | ---------- | ------------------------------------------------------------- |
| Precision@10 | 0.7+       | 70%+ of top-10 results are relevant                           |
| Recall@10    | 0.8+       | 80%+ of known relevant docs appear in top-10                  |
| MRR          | 0.8+       | First relevant result appears in top 1-2 positions on average |
| nDCG@10      | 0.7+       | Ranking order matches relevance grades well                   |

---

## A/B Testing Phase 1 vs Phase 2

### Comparison Script

Run the built-in comparison:

```bash
node scripts/compareRankingStrategies.js
```

### Manual A/B Test

```javascript
import search, { scoreDocumentsTFIDF } from "./src/search/search.js";
import scoreDocumentsCombined from "./src/ranking/combinedScorer.js";

const queries = ["react hooks", "javascript array", "docker networking"];

for (const query of queries) {
  console.log(`\n=== Query: "${query}" ===`);

  const phase1 = search(query, indexBundle, scoreDocumentsTFIDF);
  console.log("Phase 1 (TF-IDF):");
  phase1.slice(0, 3).forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.title} (${r.score.toFixed(3)})`);
  });

  const phase2 = search(query, indexBundle, scoreDocumentsCombined);
  console.log("Phase 2 (BM25 + signals):");
  phase2.slice(0, 3).forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.title} (${r.score.toFixed(3)})`);
  });
}
```

---

## Debugging & Troubleshooting

### Problem: Some documents have very high scores (> 50)

**Cause:** Authority and freshness multipliers are stacking (2.5 × 1.3 = 3.25x boost)

**Solution:** Tone down signal weights in `COMBINED_SCORER_CONFIG`:

```javascript
authorityWeight: 0.5,  // Use only 50% of authority signal strength
freshnessWeight: 0.5,
```

### Problem: Old documents dominate results

**Cause:** Freshness signal is too weak or disabled

**Solution:**

1. Check `useFreshnessBoost: true`
2. Increase `freshnessWeight` (default 1.0)
3. Decrease `FRESHNESS_CONFIG.halfLifeDays` (older content ages out faster)

### Problem: Non-official sources never rank high

**Cause:** Authority weighting is too aggressive

**Solution:**

1. Decrease authority weights in `AUTHORITY_WEIGHTS`
2. Reduce `authorityWeight` multiplier in config (default 1.0)
3. Verify your documents have correct `sourceType` field

### Problem: Evaluation metrics show all zeros

**Cause:** eval set `docId` values don't match index `docId` values

**Solution:**

1. Print `indexBundle.documents` to see actual IDs
2. Update `EXAMPLE_EVAL_SET` to match real document IDs
3. Run `node scripts/testPhase2.js` to see working example

---

## Next Steps: Phase 3 Preparation

1. **Expand eval set** to 20-50 queries (represents real search intent)
2. **Tune Phase 2 parameters** using eval set as objective function
3. **Measure Phase 1 vs Phase 2** on eval set (should improve all metrics)
4. **Plan Phase 3:** Recommendation system, semantic search

---

## Resources

- **RANKING.md** — Full mathematical background on BM25, TF-IDF, IDF
- **SYSTEM_ARCHITECTURE.md** — How Phase 2 fits into overall architecture
- **testPhase2.js** — Working examples of all APIs
- **compareRankingStrategies.js** — Strategy comparison on real data
`