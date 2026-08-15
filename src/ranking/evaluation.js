/**
 * Evaluation Framework for Phase 2 Ranking
 *
 * A critical part of Phase 2 is systematically measuring whether our ranking improvements
 * actually work. This module provides:
 *
 * 1. A fixed set of hand-judged queries and their relevant documents
 * 2. Metrics: Precision@K, Mean Reciprocal Rank (MRR), nDCG (normalized Discounted Cumulative Gain)
 * 3. Side-by-side comparison of different ranking strategies
 *
 * IMPORTANT: Building and maintaining the evaluation set is a manual task.
 * See RANKING.md § 5.3 for guidance on selecting test queries and relevance judgments.
 */

/**
 * Example evaluation set (ground truth)
 *
 * Each query has:
 * - query: the search string
 * - relevant: list of { docId, relevanceScore } where:
 *   - relevanceScore = 2: HIGHLY relevant (exact answer/core topic)
 *   - relevanceScore = 1: somewhat relevant (related but not direct)
 *   - relevanceScore = 0: not relevant (irrelevant/off-topic)
 *
 * In a real system, relevance judgments come from domain experts, but for a project
 * we can hand-judge a small set of queries we personally understand.
 */
export const EXAMPLE_EVAL_SET = [
  {
    query: "react hooks useEffect cleanup",
    relevant: [
      { docId: "doc1-react-useeffect-cleanup", relevanceScore: 2 },
      { docId: "doc4-nodejs-event-loop", relevanceScore: 0 },
    ],
    reasoning:
      "Direct answer: useEffect cleanup is the core topic. Node.js event loop is unrelated.",
  },
  {
    query: "javascript array methods",
    relevant: [{ docId: "doc2-mdn-array-methods", relevanceScore: 2 }],
    reasoning: "Direct answer: MDN array methods article.",
  },
  {
    query: "docker networking containers",
    relevant: [{ docId: "doc3-docker-networking", relevanceScore: 2 }],
    reasoning: "Direct answer: Docker networking fundamentals.",
  },
  {
    query: "async await promises",
    relevant: [
      { docId: "doc1-react-useeffect-cleanup", relevanceScore: 1 }, // Effects are async, but not the main topic
    ],
    reasoning:
      "Slight relevance: async is mentioned in effects context, but not the focus.",
  },
];

/**
 * Precision@K: fraction of top-K results that are relevant
 *
 * @param {Array<string>} rankedDocIds - Document IDs in ranked order
 * @param {Array<{docId, relevanceScore}>} relevantDocs - Ground truth relevant docs
 * @param {number} k - Evaluate only top-k results
 * @returns {number} Precision@K (0.0 to 1.0)
 */
export function precisionAtK(rankedDocIds, relevantDocs, k = 10) {
  const topK = rankedDocIds.slice(0, k);
  const relevantSet = new Set(relevantDocs.map((d) => d.docId));

  const hits = topK.filter((docId) => relevantSet.has(docId)).length;
  return k > 0 ? hits / k : 0;
}

/**
 * Recall@K: fraction of relevant documents that appear in top-K
 *
 * @param {Array<string>} rankedDocIds - Document IDs in ranked order
 * @param {Array<{docId, relevanceScore}>} relevantDocs - Ground truth relevant docs
 * @param {number} k - Evaluate only top-k results
 * @returns {number} Recall@K (0.0 to 1.0)
 */
export function recallAtK(rankedDocIds, relevantDocs, k = 10) {
  const topK = new Set(rankedDocIds.slice(0, k));

  const hits = relevantDocs.filter((d) => topK.has(d.docId)).length;
  return relevantDocs.length > 0 ? hits / relevantDocs.length : 0;
}

/**
 * Mean Reciprocal Rank (MRR): average of 1/rank for the first relevant document
 *
 * Good for: evaluating when there's ONE correct answer (e.g., "what is X?")
 * MRR of 1.0 = first result is always correct
 * MRR of 0.5 = first relevant result is on average at position 2
 *
 * @param {Array<string>} rankedDocIds - Document IDs in ranked order
 * @param {Array<{docId, relevanceScore}>} relevantDocs - Ground truth relevant docs
 * @returns {number} MRR (0.0 to 1.0)
 */
export function meanReciprocalRank(rankedDocIds, relevantDocs) {
  const relevantSet = new Set(relevantDocs.map((d) => d.docId));

  for (let i = 0; i < rankedDocIds.length; i++) {
    if (relevantSet.has(rankedDocIds[i])) {
      return 1 / (i + 1); // position is 1-indexed
    }
  }

  return 0; // no relevant document found
}

/**
 * nDCG (normalized Discounted Cumulative Gain): weighs relevance by ranking position
 *
 * Good for: graded relevance (not just binary relevant/irrelevant)
 * Penalizes relevant documents appearing lower in the ranking
 * nDCG@k of 1.0 = perfect ranking (all highly relevant docs first)
 *
 * Formula:
 *   DCG@k = Σ (2^rel_i - 1) / log_2(i + 1)  for i=1 to k
 *   iDCG@k = DCG@k with ideal (sorted) ranking
 *   nDCG@k = DCG@k / iDCG@k
 *
 * @param {Array<string>} rankedDocIds - Document IDs in ranked order
 * @param {Array<{docId, relevanceScore}>} relevantDocs - Ground truth (with relevanceScore 0-2)
 * @param {number} k - Evaluate only top-k results
 * @returns {number} nDCG@K (0.0 to 1.0)
 */
export function nDCG(rankedDocIds, relevantDocs, k = 10) {
  const relevantMap = {};
  for (const doc of relevantDocs) {
    relevantMap[doc.docId] = doc.relevanceScore;
  }

  // Compute DCG for actual ranking
  let dcg = 0;
  const topK = rankedDocIds.slice(0, k);
  for (let i = 0; i < topK.length; i++) {
    const docId = topK[i];
    const rel = relevantMap[docId] || 0; // 0 if not relevant
    dcg += (Math.pow(2, rel) - 1) / Math.log2(i + 2); // i+2 because log2(1)=0
  }

  // Compute ideal DCG (sort relevance scores descending, take top-k)
  const idealRanking = relevantDocs
    .map((d) => d.relevanceScore)
    .sort((a, b) => b - a)
    .slice(0, k);

  let iDCG = 0;
  for (let i = 0; i < idealRanking.length; i++) {
    const rel = idealRanking[i];
    iDCG += (Math.pow(2, rel) - 1) / Math.log2(i + 2);
  }

  return iDCG > 0 ? dcg / iDCG : 0;
}

/**
 * Evaluate a single query against a ranking strategy
 *
 * @param {Object} params
 * @param {Object} params.query - Query from eval set (with query, relevant fields)
 * @param {Array<{docId, score, title, url}>} params.results - Ranked results
 * @param {number} [params.k=10] - Evaluation cutoff
 * @returns {Object} Evaluation metrics
 */
export function evaluateQuery({ query, results, k = 10 }) {
  const rankedDocIds = results.map((r) => r.docId);

  return {
    query: query.query,
    metrics: {
      precision_at_k: precisionAtK(rankedDocIds, query.relevant, k),
      recall_at_k: recallAtK(rankedDocIds, query.relevant, k),
      mrr: meanReciprocalRank(rankedDocIds, query.relevant),
      ndcg: nDCG(rankedDocIds, query.relevant, k),
    },
    topK: results.slice(0, k).map((r) => ({
      docId: r.docId,
      title: r.title,
      isRelevant: query.relevant.some((rel) => rel.docId === r.docId),
      relevanceScore:
        query.relevant.find((rel) => rel.docId === r.docId)?.relevanceScore ||
        0,
      score: r.score.toFixed(3),
    })),
  };
}

/**
 * Run full evaluation across multiple queries
 *
 * @param {Array<Object>} evalSet - Array of {query, relevant} objects
 * @param {Function} rankingFunction - The ranking function to evaluate
 * @param {Object} indexBundle - {index, docLengths, avgDocLength, totalDocuments, documents}
 * @param {number} [k=10] - Evaluation cutoff
 * @returns {Object} Aggregate and per-query results
 */
export function runFullEvaluation(
  evalSet,
  rankingFunction,
  indexBundle,
  k = 10,
) {
  const results = [];
  const allMetrics = {
    precision_at_k: [],
    recall_at_k: [],
    mrr: [],
    ndcg: [],
  };

  for (const queryItem of evalSet) {
    const rankedResults = rankingFunction(queryItem.query, indexBundle);

    const evalResult = evaluateQuery({
      query: queryItem,
      results: rankedResults,
      k,
    });

    results.push(evalResult);

    // Aggregate metrics
    allMetrics.precision_at_k.push(evalResult.metrics.precision_at_k);
    allMetrics.recall_at_k.push(evalResult.metrics.recall_at_k);
    allMetrics.mrr.push(evalResult.metrics.mrr);
    allMetrics.ndcg.push(evalResult.metrics.ndcg);
  }

  // Compute averages
  const avgMetrics = {};
  for (const [key, values] of Object.entries(allMetrics)) {
    avgMetrics[key] = values.reduce((a, b) => a + b, 0) / values.length;
  }

  return {
    config: {
      evalSetSize: evalSet.length,
      k,
    },
    averageMetrics: avgMetrics,
    perQueryResults: results,
  };
}

/**
 * Pretty-print evaluation results
 */
export function printEvaluationResults(evalResults) {
  console.log("\n========== EVALUATION RESULTS ==========");
  console.log(
    `Eval Set: ${evalResults.config.evalSetSize} queries, k=${evalResults.config.k}\n`,
  );

  console.log("Average Metrics:");
  for (const [metric, value] of Object.entries(evalResults.averageMetrics)) {
    console.log(`  ${metric}: ${value.toFixed(3)}`);
  }

  console.log("\nPer-Query Breakdown:");
  for (const result of evalResults.perQueryResults) {
    console.log(`\nQuery: "${result.query}"`);
    console.log(`  Precision@k: ${result.metrics.precision_at_k.toFixed(3)}`);
    console.log(`  Recall@k:    ${result.metrics.recall_at_k.toFixed(3)}`);
    console.log(`  MRR:         ${result.metrics.mrr.toFixed(3)}`);
    console.log(`  nDCG:        ${result.metrics.ndcg.toFixed(3)}`);
  }
}

export default {
  precisionAtK,
  recallAtK,
  meanReciprocalRank,
  nDCG,
  evaluateQuery,
  runFullEvaluation,
  printEvaluationResults,
  EXAMPLE_EVAL_SET,
};
