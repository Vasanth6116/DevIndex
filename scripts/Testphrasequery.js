import loadSampleData from "../src/loadData.js";
import pipeline from "../src/TextProcessing/pipeline.js";
import buildIndex from "../src/Indexing/buildIndex.js";
import phraseSearch from "../src/Search/phraseSearch.js";

const documents = loadSampleData();
const { index } = buildIndex(documents, pipeline);

// POSITIVE CASE: "cleanup function" — these words ARE adjacent in doc1's
// real content ("...runs before the component is removed... cleanup function...").
// From the actual index dump: cleanup positions include 62, function positions
// include 63 -> 62 + 1 = 63, so this SHOULD match doc1.
console.log('Phrase: "cleanup function"');
console.log("Matches:", phraseSearch("cleanup function", index));

// NEGATIVE CASE: "react hook" — both words DO appear in doc1, but not
// consecutively (react positions: 11,32,44,65,80 | hook position: 34).
// None of react's positions + 1 equal 34, so this should NOT match,
// even though a plain keyword search WOULD match doc1 for both terms.
console.log('\nPhrase: "react hook"');
console.log("Matches:", phraseSearch("react hook", index));

// Try one from your own data — CHANGE this to a phrase you know appears
// verbatim, consecutively, in one of your sample documents.
console.log('\nPhrase: "event loop"');
console.log("Matches:", phraseSearch("event loop", index));
