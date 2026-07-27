import pipeline from "../TextProcessing/pipeline.js";
import phraseQuery from "./Phrasequery.js";

/**
 * phraseSearch.js
 *
 * Convenience wrapper: takes a raw two-word phrase string (e.g., "cleanup function"),
 * runs it through the SAME pipeline used everywhere else, and checks for adjacency.
 *
 * Deliberately limited to exactly two words for now — this is the core algorithm
 * from INDEXING.md §5. Extending it to 3+ word phrases (checking each consecutive
 * pair) is a natural next step, but adding that complexity before this base case
 * is proven correct would make debugging harder, not easier.
 */
export default function phraseSearch(phraseText, index) {
  const tokens = pipeline(phraseText);
  const terms = tokens.map((t) => t.value);

  if (terms.length !== 2) {
    throw new Error(
      `phraseSearch currently only supports exactly 2-word phrases. Got ${terms.length} terms: [${terms.join(", ")}]`
    );
  }

  const [term1, term2] = terms;
  return phraseQuery(term1, term2, index);
}