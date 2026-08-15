/**
 * BM25 Ranking Implementation
 *
 * BM25 (Best Matching 25) is the industry-standard ranking function used in
 * Elasticsearch, Lucene, and production search engines.
 *
 * References:
 * - RANKING.md § 5 for full mathematical derivation
 * - K1 and B parameter effects explained in RANKING.md § 5.2
 *
 * Formula:
 *   BM25(t,d) = IDF(t) × (tf(t,d) × (k1 + 1)) / (tf(t,d) + k1 × (1 - b + b × |d|/avgdl))
 *
 * Where:
 *   - tf(t,d) = raw term frequency in document d
 *   - IDF(t) = log((N - df(t) + 0.5) / (df(t) + 0.5) + 1)
 *   - k1 = term frequency saturation parameter (default 1.5)
 *   - b = document length normalization parameter (default 0.75)
 *   - |d| = length of document d (in tokens)
 *   - avgdl = average document length in corpus
 *   - N = total number of documents
 *   - df(t) = document frequency (number of documents containing t)
 */

/**
 * Compute BM25's IDF variant
 * Different from classic TF-IDF IDF to avoid negative values for very common terms
 *
 * @param {number} df - Document frequency (how many docs contain this term)
 * @param {number} totalDocuments - Total number of documents in corpus
 * @returns {number} BM25 IDF score
 */
export function computeBM25IDF(df, totalDocuments) {
  // Avoid division by zero and negative logarithms
  // The +0.5 smoothing constants prevent edge cases
  return Math.log((totalDocuments - df + 0.5) / (df + 0.5) + 1);
}

/**
 * Score documents using BM25
 *
 * @param {Object} params - Parameters object
 * @param {string[]} params.queryTerms - Terms from the processed query
 * @param {Object} params.index - Inverted index (term -> postings)
 * @param {Object} params.docLengths - Mapping of docId -> number of tokens
 * @param {number} params.avgDocLength - Average document length across corpus
 * @param {number} params.totalDocuments - Total number of documents
 * @param {number} [params.k1=1.5] - Term frequency saturation parameter
 * @param {number} [params.b=0.75] - Document length normalization parameter
 * @returns {Array<{docId, score}>} Ranked documents (descending by score)
 */
export function scoreDocumentsBM25({
  queryTerms,
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  k1 = 1.5,
  b = 0.75,
}) {
  const scores = {}; // docId -> accumulated BM25 score across all query terms

  for (const term of queryTerms) {
    const entry = index[term];
    if (!entry) continue; // term doesn't exist in corpus

    const df = entry.documentFrequency;
    const idf = computeBM25IDF(df, totalDocuments);

    // Iterate over all documents containing this term
    for (const { docId, termFreq } of entry.postings) {
      const docLength = docLengths[docId] || 1; // guard against missing lengths

      // BM25 numerator: tf(t,d) × (k1 + 1)
      const numerator = termFreq * (k1 + 1);

      // BM25 denominator: tf(t,d) + k1 × (1 - b + b × |d|/avgdl)
      const lengthNormalizationFactor = 1 - b + (b * docLength) / avgDocLength;
      const denominator = termFreq + k1 * lengthNormalizationFactor;

      // BM25 score component for this term
      const bm25Score = idf * (numerator / denominator);

      scores[docId] = (scores[docId] || 0) + bm25Score;
    }
  }

  return Object.entries(scores)
    .map(([docId, score]) => ({ docId, score }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Export both scoring functions for flexibility
 * Default is BM25, but can be used alongside TF-IDF for comparison
 */
export default scoreDocumentsBM25;
