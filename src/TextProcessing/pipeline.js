import lowerCase from "./lowerCase.js";
import unicodeNormalize from "./unicodeNormalize.js";
import lexer from "./lexerTokenizer.js";
import removeStopWords from "./stopWordRemover.js";
import stemming from "./stemming.js";
export default function pipeline(rawText) {
  const lowered = lowerCase(rawText);
  const normalized = unicodeNormalize(lowered);
  const tokens = lexer(normalized);
  const withoutStopWords = removeStopWords(tokens);
  const stemmed = stemming(withoutStopWords);
  return stemmed;
}
  