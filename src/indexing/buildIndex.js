export default function buildIndex(documents, pipeline) {
  const index = {};
  const docLengths = {};
  let totalTokensAcrossCorpus = 0;
  for (const doc of documents) {
    const tokens = pipeline(doc.content);
    docLengths[doc.id] = tokens.length;
    totalTokensAcrossCorpus += tokens.length;
    //pass 1 count the frequency and position of tokens in single document
    const termsInThisDoc = {};
    tokens.forEach((token, position) => {
      const term = token.value;
      if (!termsInThisDoc[term]) {
        termsInThisDoc[term] = { termFreq: 0, position: [] };
      }
      termsInThisDoc[term].termFreq++;
      termsInThisDoc[term].position.push(position);
    });
    //pass 2 merging into global index
    for (const [term, { termFreq, position }] of Object.entries(
      termsInThisDoc,
    )) {
      if (!index[term]) {
        index[term] = { documentFrequency: 0, postings: [] };
      }
      index[term].postings.push({ docId: doc.id, termFreq, position });
      index[term].documentFrequency++;
    }
  }
  const totalDocuments = documents.length;
  const avgDocLength = totalDocuments > 0 ? totalTokensAcrossCorpus / totalDocuments : 0;
  return { index, docLengths, avgDocLength, totalDocuments };
}
