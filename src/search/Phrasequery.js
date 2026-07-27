/**
 * phraseQuery.js
 *
 * Implements exact phrase matching using position data (INDEXING.md §5).
 * "cleanup function" should match a document ONLY if "function" appears
 * immediately after "cleanup" — not just if both words appear anywhere in it.
 *
 * INPUT: two already-processed terms (run through pipeline() beforehand),
 *        and the index object from buildIndex().
 * OUTPUT: array of docIds where term1 is immediately followed by term2.
 */
export default function phraseQuery(term1, term2, index) {
  const entry1 = index[term1];
  const entry2 = index[term2];

  // If either term doesn't exist anywhere in the corpus, no document can
  // possibly contain the phrase.
  if (!entry1 || !entry2) return [];

  // Map docId -> positions, for O(1) lookup instead of nested scanning.
  const positionsByDocForTerm1 = new Map(
    entry1.postings.map((p) => [p.docId, p.position ?? p.positions ?? []]),
  );
  const positionsByDocForTerm2 = new Map(
    entry2.postings.map((p) => [p.docId, p.position ?? p.positions ?? []]),
  );

  const matchingDocIds = [];

  for (const [docId, positions1] of positionsByDocForTerm1) {
    const positions2 = positionsByDocForTerm2.get(docId);
    if (!positions2) continue; // term2 never appears in this document at all

    // Use a Set so "does p+1 exist in positions2?" is an O(1) check,
    // not an O(n) scan through positions2 for every position in positions1.
    const positions2Set = new Set(positions2);
    const isAdjacentSomewhere = positions1.some((p) => positions2Set.has(p + 1));

    if (isAdjacentSomewhere) {
      matchingDocIds.push(docId);
    }
  }

  return matchingDocIds;
}