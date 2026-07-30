export function computeIDF(term, index, totalDocuments) {
  const entry = index[term];
  if (!entry) return 0; // term never appears in the corpus at all — no signal to give
  return Math.log(totalDocuments / entry.documentFrequency);
}

export function scoreDocumentsTFIDF({
  queryTerms,
  index,
  docLengths,
  totalDocuments,
}) {
  const scores = {}; // docId -> accumulated score across all query terms

  for (const term of queryTerms) {
    const entry = index[term];
    if (!entry) continue; // this query term doesn't exist anywhere in the corpus

    const idf = computeIDF(term, index, totalDocuments);

    for (const { docId, termFreq } of entry.postings) {
      const docLength = docLengths[docId] || 1; // guard against divide-by-zero
      const tf = termFreq / docLength;
      const tfidf = tf * idf;
      scores[docId] = (scores[docId] || 0) + tfidf;
    }
  }

  return Object.entries(scores)
    .map(([docId, score]) => ({ docId, score }))
    .sort((a, b) => b.score - a.score);
}
