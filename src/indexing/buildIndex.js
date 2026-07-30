export default function buildIndex(documents, pipeline) {
  //const index = {};
  const index = Object.create(null);
  const docLengths = {};
  let totalTokensAcrossCorpus = 0;
  for (const doc of documents) {
    const tokens = pipeline(doc.text);
    docLengths[doc.id] = tokens.length;
    totalTokensAcrossCorpus += tokens.length;
    //pass 1 count the frequency and position of tokens in single document
    //const termsInThisDoc = {};
    const termsInThisDoc = Object.create(null);
    tokens.forEach((token, position) => {
      const term = token.value;
      if (!termsInThisDoc[term]) {
        termsInThisDoc[term] = { termFreq: 0, position: [] };
      }
      termsInThisDoc[term].termFreq++;
      try {
        termsInThisDoc[term].position.push(position);
      } catch (e) {
        console.log("first");
        console.error(
          `Error processing position for term "${term}" in document ID "${doc.id}":`,
          e,
        );
      }
    });
    //pass 2 merging into global index
    for (const [term, { termFreq, position }] of Object.entries(
      termsInThisDoc,
    )) {
      if (!index[term]) {
        index[term] = { documentFrequency: 0, postings: [] };
      }
      try {
        index[term].postings.push({ docId: doc.id, termFreq, position });
      } catch (e) {
        console.log("second");
        console.error(
          `Error processing term "${term}" for document ID "${doc.id}":`,
          e,
        );
      }

      index[term].documentFrequency++;
    }
  }
  const totalDocuments = documents.length;
  const avgDocLength =
    totalDocuments > 0 ? totalTokensAcrossCorpus / totalDocuments : 0;
  return { index, docLengths, avgDocLength, totalDocuments };
}
