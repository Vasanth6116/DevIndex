import loadSampleData from "../src/loadData.js";
import pipeline from "../src/TextProcessing/pipeline.js";
import buildIndex from "../src/Indexing/buildIndex.js";
import search from "../src/Search/search.js";

const documents = loadSampleData();
const { index, docLengths, avgDocLength, totalDocuments } = buildIndex(documents, pipeline);

const indexBundle = { index, docLengths, avgDocLength, totalDocuments, documents };

// CHANGE THESE to queries relevant to YOUR actual sample-data content
const queries = [
  "react hook cleanup",
  "docker networking",
  "event loop",
  "binary search algorithm",
];

for (const query of queries) {
  console.log(`\nQuery: "${query}"`);
  const results = search(query, indexBundle);

  if (results.length === 0) {
    console.log("  (no results)");
    continue;
  }

  results.forEach((r, i) => {
    console.log(`  ${i + 1}. ${r.title}  [score: ${r.score.toFixed(4)}]  (${r.docId})`);
  });
}