import pipeline from "../TextProcessing/pipeline.js";
import { scoreDocumentsTFIDF } from "../Ranking/tfidf.js";

/**
 * search.js
 *
 * The orchestration layer: takes a raw query string, runs it through the
 * SAME pipeline used to build the index (critical — see TEXT_PROCESSING.md),
 * scores candidate documents, and attaches human-readable metadata
 * (title/url) for display.
 *
 * The `scorer` parameter defaults to TF-IDF but accepts ANY function with
 * the same signature — this is what lets you swap in BM25 later with zero
 * changes to this file, just by passing a different function in.
 */
export default function search(query, indexBundle, scorer = scoreDocumentsTFIDF) {
  const { index, docLengths, avgDocLength, totalDocuments, documents } = indexBundle;

  const queryTokens = pipeline(query);
  const queryTerms = queryTokens.map((t) => t.value);

  const ranked = scorer({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
  });

  return ranked.map(({ docId, score }) => {
    const doc = documents.find((d) => d.id === docId);
    return {
      docId,
      score,
      title: doc?.title,
      url: doc?.url,
      sourceType: doc?.sourceType,
    };
  });
}