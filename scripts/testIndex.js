import loadSampleData from "../src/loadData.js";
import pipeline from "../src/TextProcessing/pipeline.js";
import buildIndex from "../src/Indexing/buildIndex.js";
import { saveIndex } from "../src/Indexing/indexStore.js";

const documents = loadSampleData();
console.log(`Loaded ${documents.length} documents.`);

const { index, docLengths, avgDocLength, totalDocuments } = buildIndex(
  documents,
  pipeline,
);
const vocabularySize = Object.keys(index).length;
console.log(`Built index with ${vocabularySize} unique terms.`);
console.log(
  `Total documents: ${totalDocuments}, average doc length: ${avgDocLength.toFixed(1)} tokens.\n`,
);

saveIndex({ index, docLengths, avgDocLength, totalDocuments });

const termsToCheck = ["event", "hook", "docker"];

for (const term of termsToCheck) {
  console.log(`\nIndex entry for "${term}":`);
  console.log(
    index[term] ? JSON.stringify(index[term], null, 2) : "  (not found)",
  );
}
