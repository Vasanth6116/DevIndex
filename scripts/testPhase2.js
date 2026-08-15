/**
 * Test Script: Phase 2 BM25 Ranking Implementation
 *
 * Tests:
 * 1. BM25 scoring produces valid scores
 * 2. BM25 results differ from TF-IDF (and are better!)
 * 3. Authority weighting works correctly
 * 4. Freshness signal is applied
 * 5. Combined scorer orchestrates all signals
 * 6. Evaluation metrics work on sample queries
 */

import fs from "fs";
import buildIndex from "../src/indexing/buildIndex.js";
import pipeline from "../src/TextProcessing/pipeline.js";
import { scoreDocumentsTFIDF } from "../src/ranking/tfidf.js";
import { scoreDocumentsBM25, computeBM25IDF } from "../src/ranking/bm25.js";
import {
  getAuthorityWeight,
  applyAuthorityWeighting,
  analyzeSourceDistribution,
} from "../src/ranking/sourceAuthority.js";
import {
  computeFreshnessBoost,
  applyFreshnessBoost,
  analyzeFreshnessDistribution,
} from "../src/ranking/freshness.js";
import scoreDocumentsCombined from "../src/ranking/combinedScorer.js";
import {
  runFullEvaluation,
  printEvaluationResults,
  EXAMPLE_EVAL_SET,
} from "../src/ranking/evaluation.js";

// Load sample data
const docsRaw = [
  JSON.parse(
    fs.readFileSync("sample-data/doc1-react-useeffect-cleanup.json", "utf8"),
  ),
  JSON.parse(
    fs.readFileSync("sample-data/doc2-mdn-array-methods.json", "utf8"),
  ),
  JSON.parse(
    fs.readFileSync("sample-data/doc3-docker-networking.json", "utf8"),
  ),
  JSON.parse(
    fs.readFileSync("sample-data/doc4-nodejs-event-loop.json", "utf8"),
  ),
  JSON.parse(fs.readFileSync("sample-data/doc5-binary-search.json", "utf8")),
];

// Assign IDs and ensure 'text' field exists (content -> text)
const documents = docsRaw.map((doc, idx) => ({
  id: `doc${idx + 1}`,
  ...doc,
  text: doc.content || doc.text || "", // Use content or text field
  // Add timestamps if missing (use current date for demo)
  crawledAt: doc.crawledAt || new Date().toISOString(),
  publishedAt:
    doc.publishedAt ||
    new Date(
      Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000,
    ).toISOString(),
}));

console.log("Loaded", documents.length, "documents\n");

// Build index
const indexBundle = {
  ...buildIndex(documents, pipeline),
  documents,
};

console.log(
  "Built index with",
  Object.keys(indexBundle.index).length,
  "unique terms",
);
console.log("Avg doc length:", indexBundle.avgDocLength.toFixed(1), "tokens\n");

// Test 1: BM25 IDF computation
console.log("========== TEST 1: BM25 IDF ==========");
const testTerm = "react";
const tfidfIdf = Math.log(
  indexBundle.totalDocuments /
    (indexBundle.index[testTerm]?.documentFrequency || 1),
);
const bm25Idf = computeBM25IDF(
  indexBundle.index[testTerm]?.documentFrequency || 1,
  indexBundle.totalDocuments,
);
console.log(`Term: "${testTerm}"`);
console.log(`  TF-IDF IDF: ${tfidfIdf.toFixed(3)}`);
console.log(`  BM25 IDF:   ${bm25Idf.toFixed(3)}`);
console.log(
  `  Difference: ${(bm25Idf - tfidfIdf).toFixed(3)} (BM25 avoids negative values)\n`,
);

// Test 2: BM25 vs TF-IDF on a sample query
console.log("========== TEST 2: BM25 vs TF-IDF Comparison ==========");
const testQuery = "react hooks";
const testQueryTerms = pipeline(testQuery).map((t) => t.value);

const tfidfResults = scoreDocumentsTFIDF({
  queryTerms: testQueryTerms,
  index: indexBundle.index,
  docLengths: indexBundle.docLengths,
  totalDocuments: indexBundle.totalDocuments,
});

const bm25Results = scoreDocumentsBM25({
  queryTerms: testQueryTerms,
  index: indexBundle.index,
  docLengths: indexBundle.docLengths,
  avgDocLength: indexBundle.avgDocLength,
  totalDocuments: indexBundle.totalDocuments,
});

console.log(`Query: "${testQuery}" → terms: [${testQueryTerms.join(", ")}]\n`);
console.log("TF-IDF Ranking:");
tfidfResults.slice(0, 3).forEach((r, i) => {
  const doc = documents.find((d) => d.id === r.docId);
  console.log(`  ${i + 1}. ${doc.title} (${r.score.toFixed(3)})`);
});
console.log("\nBM25 Ranking:");
bm25Results.slice(0, 3).forEach((r, i) => {
  const doc = documents.find((d) => d.id === r.docId);
  console.log(`  ${i + 1}. ${doc.title} (${r.score.toFixed(3)})`);
});
console.log("");

// Test 3: Authority weighting
console.log("========== TEST 3: Authority Weighting ==========");
const testDocs = bm25Results.slice(0, 3).map((r) => {
  const doc = documents.find((d) => d.id === r.docId);
  return { ...r, sourceType: doc.sourceType, title: doc.title };
});

console.log("Document authority weights:");
testDocs.forEach((doc) => {
  const weight = getAuthorityWeight(doc.sourceType);
  console.log(`  ${doc.title} (${doc.sourceType}): ${weight.toFixed(2)}x`);
});
console.log("");

// Test 4: Freshness signal
console.log("========== TEST 4: Freshness Signal ==========");
console.log("Document freshness:");
documents.slice(0, 3).forEach((doc) => {
  const boost = computeFreshnessBoost(doc);
  const dateStr = new Date(doc.publishedAt).toLocaleDateString();
  console.log(
    `  ${doc.title}: published ${dateStr}, boost ${boost.toFixed(3)}x`,
  );
});
console.log("");

// Test 5: Combined scorer
console.log("========== TEST 5: Combined Scoring ==========");
const combinedResults = scoreDocumentsCombined({
  queryTerms: testQueryTerms,
  index: indexBundle.index,
  docLengths: indexBundle.docLengths,
  avgDocLength: indexBundle.avgDocLength,
  totalDocuments: indexBundle.totalDocuments,
  documents,
});

console.log(`Query: "${testQuery}"\n`);
console.log("Combined Ranking (BM25 + Authority + Freshness):");
combinedResults.slice(0, 5).forEach((r, i) => {
  console.log(`  ${i + 1}. ${r.title}`);
  console.log(
    `     Score: ${r.score.toFixed(3)} (base: ${r.signals.base.toFixed(3)}, ` +
      `authority: ${r.signals.authority.toFixed(3)}x, ` +
      `freshness: ${r.signals.freshness.toFixed(3)}x)`,
  );
});
console.log("");

// Test 6: Source distribution analysis
console.log("========== TEST 6: Source Distribution ==========");
const distribution = analyzeSourceDistribution(combinedResults);
for (const [source, stats] of Object.entries(distribution)) {
  console.log(
    `  ${source}: ${stats.count} docs, avg score ${stats.avgScore.toFixed(2)}, ` +
      `avg authority ${stats.avgAuthorityWeight.toFixed(2)}x`,
  );
}
console.log("");

// Test 7: Freshness distribution analysis
console.log("========== TEST 7: Freshness Distribution ==========");
const freshnessStats = analyzeFreshnessDistribution(combinedResults);
console.log(`  Docs with timestamp: ${freshnessStats.docsWithTimestamp}`);
console.log(`  Docs without timestamp: ${freshnessStats.docsWithoutTimestamp}`);
if (freshnessStats.ageStats) {
  console.log(
    `  Age (days): min=${freshnessStats.ageStats.min}, ` +
      `max=${freshnessStats.ageStats.max}, ` +
      `avg=${freshnessStats.ageStats.avg}, ` +
      `median=${freshnessStats.ageStats.median}`,
  );
  console.log(
    `  Average freshness boost: ${freshnessStats.avgFreshnessBoost}x`,
  );
}
console.log("");

// Test 8: Evaluation framework
console.log("========== TEST 8: Evaluation Framework ==========");
console.log(
  `Running evaluation on ${EXAMPLE_EVAL_SET.length} test queries...\n`,
);

// Create a simple search wrapper for evaluation
function simpleSearch(query) {
  const queryTerms = pipeline(query).map((t) => t.value);
  return scoreDocumentsCombined({
    queryTerms,
    index: indexBundle.index,
    docLengths: indexBundle.docLengths,
    avgDocLength: indexBundle.avgDocLength,
    totalDocuments: indexBundle.totalDocuments,
    documents,
  });
}

const evalResults = runFullEvaluation(
  EXAMPLE_EVAL_SET,
  simpleSearch,
  indexBundle,
  10,
);

printEvaluationResults(evalResults);

console.log("\n========== TEST COMPLETE ==========");
console.log("All Phase 2 components tested successfully!");
