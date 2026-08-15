/**
 * Comparison Script: TF-IDF vs BM25 vs Combined
 *
 * Side-by-side comparison of different ranking strategies
 * Run: node scripts/compareRankingStrategies.js
 */

import fs from "fs";
import buildIndex from "../src/indexing/buildIndex.js";
import pipeline from "../src/TextProcessing/pipeline.js";
import search, { scoreDocumentsTFIDF } from "../src/search/search.js";
import { scoreDocumentsBM25 } from "../src/ranking/bm25.js";
import scoreDocumentsCombined, {
  scoreDocumentsBaselineOnly,
  scoreDocumentsWithAuthority,
} from "../src/ranking/combinedScorer.js";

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

const documents = docsRaw.map((doc, idx) => ({
  id: `doc${idx + 1}`,
  ...doc,
  text: doc.content || doc.text || "", // Use content or text field
  crawledAt: doc.crawledAt || new Date().toISOString(),
  publishedAt:
    doc.publishedAt ||
    new Date(
      Date.now() - Math.random() * 180 * 24 * 60 * 60 * 1000,
    ).toISOString(),
}));

const indexBundle = {
  ...buildIndex(documents, pipeline),
  documents,
};

console.log("Loaded", documents.length, "documents\n");

// Test queries
const queries = [
  "react hooks useEffect",
  "javascript array methods",
  "docker networking",
  "async await promises",
  "binary search algorithm",
];

// Wrapper functions to create consistent scorer signatures
function scorerTFIDF({
  queryTerms,
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
}) {
  return scoreDocumentsTFIDF({
    queryTerms,
    index,
    docLengths,
    totalDocuments,
  }).map((r) => {
    const doc = documents.find((d) => d.id === r.docId);
    return { ...r, sourceType: doc?.sourceType, title: doc?.title };
  });
}

function scorerBM25({
  queryTerms,
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
}) {
  return scoreDocumentsBM25({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
  }).map((r) => {
    const doc = documents.find((d) => d.id === r.docId);
    return { ...r, sourceType: doc?.sourceType, title: doc?.title };
  });
}

// Run comparison
console.log("========== RANKING STRATEGY COMPARISON ==========\n");

for (const query of queries) {
  console.log(`Query: "${query}"`);
  console.log("─".repeat(60));

  const tfidfResults = scorerTFIDF({
    queryTerms: pipeline(query).map((t) => t.value),
    index: indexBundle.index,
    docLengths: indexBundle.docLengths,
    avgDocLength: indexBundle.avgDocLength,
    totalDocuments: indexBundle.totalDocuments,
    documents,
  });

  const bm25Results = scorerBM25({
    queryTerms: pipeline(query).map((t) => t.value),
    index: indexBundle.index,
    docLengths: indexBundle.docLengths,
    avgDocLength: indexBundle.avgDocLength,
    totalDocuments: indexBundle.totalDocuments,
    documents,
  });

  const combinedResults = scoreDocumentsCombined({
    queryTerms: pipeline(query).map((t) => t.value),
    index: indexBundle.index,
    docLengths: indexBundle.docLengths,
    avgDocLength: indexBundle.avgDocLength,
    totalDocuments: indexBundle.totalDocuments,
    documents,
  });

  console.log("\nTF-IDF (Phase 1 - Baseline):");
  tfidfResults.slice(0, 3).forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.title} (${r.score.toFixed(4)})`);
  });

  console.log("\nBM25 (Phase 2 - Better ranking):");
  bm25Results.slice(0, 3).forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.title} (${r.score.toFixed(4)})`);
  });

  console.log("\nCombined (BM25 + Authority + Freshness):");
  combinedResults.slice(0, 3).forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.title} (${r.score.toFixed(4)})`);
    if (r.signals) {
      console.log(
        `     [base: ${r.signals.base.toFixed(3)}, ` +
          `authority: ${r.signals.authority.toFixed(2)}x, ` +
          `freshness: ${r.signals.freshness.toFixed(2)}x]`,
      );
    }
  });

  console.log("\n");
}

console.log("========== COMPARISON COMPLETE ==========");
