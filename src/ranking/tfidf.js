/**
 * tfidf.js
 *
 * Implements TF-IDF scoring exactly as derived in RANKING.md §2-4.
 * Pure functions only — no file I/O, no query parsing. That separation is
 * deliberate: it makes this file trivially unit-testable (feed it a fake
 * index object, check the score matches a hand calculation) without needing
 * real documents or a real pipeline.
 */

/**
 * idf(t) = log( N / df(t) )
 * Rare terms (small df) → high IDF. Common terms (large df) → low IDF.
 */
export function computeIDF(term, index, totalDocuments) {
  const entry = index[term];
  if (!entry) return 0; // term never appears in the corpus at all — no signal to give
  return Math.log(totalDocuments / entry.documentFrequency);
}

/**
 * Scores and ranks every document that contains at least one query term.
 *
 * INPUT shape (all bundled into one object so this function has the SAME
 * signature as scoreDocumentsBM25 later — meaning search.js can swap between
 * them without changing how it's called):
 *   {
 *     queryTerms: ["react", "hook"],       // already run through pipeline()
 *     index,                                 // from buildIndex()
 *     docLengths,                              // from buildIndex()
 *     totalDocuments                             // from buildIndex()
 *   }
 *
 * OUTPUT: [{ docId, score }, ...] sorted highest score first.
 */
export function scoreDocumentsTFIDF({ queryTerms, index, docLengths, totalDocuments }) {
  const scores = {}; // docId -> accumulated score across all query terms

  for (const term of queryTerms) {
    const entry = index[term];
    if (!entry) continue; // this query term doesn't exist anywhere in the corpus

    const idf = computeIDF(term, index, totalDocuments);

    for (const { docId, termFreq } of entry.postings) {
      const docLength = docLengths[docId] || 1; // guard against divide-by-zero
      const tf = termFreq / docLength;
      const tfidf = tf * idf;

      // A document scores higher the more query terms it matches — this sum
      // is exactly the score(q, d) = Σ tfidf(t, d) formula from RANKING.md §4.
      scores[docId] = (scores[docId] || 0) + tfidf;
    }
  }

  return Object.entries(scores)
    .map(([docId, score]) => ({ docId, score }))
    .sort((a, b) => b.score - a.score);
}