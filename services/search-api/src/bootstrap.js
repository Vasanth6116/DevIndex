import connectDB from "../../../src/db/connection.js";
import RawPage from "../../../src/db/models/RawPage.js";
import pipeline from "../../../src/TextProcessing/pipeline.js";
import buildIndex from "../../../src/indexing/buildIndex.js";
import processDocument from "../../../src/processor/processDocument.js";
let cachedIndexBundle = null;

export async function getIndexBundle() {
  // ----------------------------------------
  // Already bootstrapped
  // ----------------------------------------
  if (cachedIndexBundle) {
    return cachedIndexBundle;
  }

  // ----------------------------------------
  // Connect to MongoDB
  // ----------------------------------------
  await connectDB();

  // ----------------------------------------
  // Load successfully crawled pages
  // ----------------------------------------
  const rawPages = await RawPage.find({
    httpStatus: 200,
    lastCrawlError: null,
  }).lean();

  console.log(`[Bootstrap] Loaded ${rawPages.length} pages from MongoDB.`);

  // ----------------------------------------
  // Convert HTML into searchable documents
  // ----------------------------------------
  const documents = rawPages.map(processDocument);

  console.log(
    `[Bootstrap] Processed ${documents.length} searchable documents.`,
  );

  // ----------------------------------------
  // Build the inverted index
  // ----------------------------------------
  const { index, docLengths, avgDocLength, totalDocuments } = buildIndex(
    documents,
    pipeline,
  );

  console.log(`[Bootstrap] Indexed ${totalDocuments} documents.`);

  console.log(
    `[Bootstrap] Vocabulary Size: ${Object.keys(index).length} unique terms.`,
  );

  // ----------------------------------------
  // Cache everything in memory
  // ----------------------------------------
  cachedIndexBundle = {
    documents,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
  };

  console.log("[Bootstrap] Search engine is ready.");

  return cachedIndexBundle;
}
