import lowerCase from "./lowerCase.js";
import unicodeNormalize from "./unicodeNormalize.js";
import lexer from "./lexerTokenizer.js";
import removeStopWords from "./stopWordRemover.js";
import stemming from "./stemming.js";

/**
 * pipeline.js
 *
 * The single source of truth for turning raw text into final, searchable tokens.
 *
 * CRITICAL RULE (from TEXT_PROCESSING.md): both the INDEXER (processing documents)
 * and the SEARCH function (processing user queries) must call THIS SAME function.
 * Never re-implement these steps separately in two places — if they drift apart
 * even slightly, queries will silently stop matching documents they should match.
 */
export default function pipeline(rawText) {
  const lowered = lowerCase(rawText);
  const normalized = unicodeNormalize(lowered);
  const tokens = lexer(normalized);
  const withoutStopWords = removeStopWords(tokens);
  const stemmed = stemming(withoutStopWords);
  return stemmed;
}
