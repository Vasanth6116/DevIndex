import pipeline from "../TextProcessing/pipeline.js";
import { scoreDocumentsTFIDF } from "../Ranking/tfidf.js";
import scoreDocumentsCombined from "../Ranking/combinedScorer.js";

/**
 * search.js
 *
 * The orchestration layer: takes a raw query string, runs it through the
 * SAME pipeline used to build the index (critical — see TEXT_PROCESSING.md),
 * scores candidate documents, and attaches human-readable metadata
 * (title/url) for display.
 *
 * The `scorer` parameter defaults to the combined scorer (BM25 + authority + freshness)
 * but accepts ANY function with the same signature. This allows easy experimentation
 * with different ranking strategies.
 *
 * Phase 1: scoreDocumentsTFIDF (baseline)
 * Phase 2: scoreDocumentsCombined (BM25 + signals)
 */
export default function search(
  query,
  indexBundle,
  scorer = scoreDocumentsCombined,
) {
  const { index, docLengths, avgDocLength, totalDocuments, documents } =
    indexBundle;

  const queryTokens = pipeline(query);
  const queryTerms = queryTokens.map((t) => t.value);

  const ranked = scorer({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
    documents, // Combined scorer needs full document metadata for authority/freshness
  });

  return ranked.map(({ docId, score, signals }) => {
    const doc = documents.find((d) => d.id === docId);
    return {
      docId,
      score,
      title: doc?.title,
      url: doc?.url,
      sourceType: doc?.sourceType,
      signals, // Include signal breakdown for transparency
    };
  });
}

/**
 * Export alternative scorers for comparison
 */
export { scoreDocumentsTFIDF, scoreDocumentsCombined };
