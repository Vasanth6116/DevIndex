// testFullPipeline.js  (place at project root, next to index.js)
import loadSampleData from "./src/loadData.js";
import pipeline from "./src/TextProcessing/pipeline.js";

const documents = loadSampleData(); // uses the default sample-data/ path

console.log(`Loaded ${documents.length} documents.\n`);

for (const doc of documents) {
  console.log(`\n--- ${doc.title} (${doc.id}) ---`);
  const processedTokens = pipeline(doc.content);
  console.log(
    processedTokens.map((t) => `${t.value} (${t.type})`).slice(0, 15) // first 15 tokens, just to eyeball
  );
}