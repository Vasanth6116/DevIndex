import lowerCase from "./src/TextProcessing/lowerCase.js";
import unicodeNormalize from "./src/TextProcessing/unicodeNormalize.js";
import lexer from "./src/TextProcessing/lexerTokenizer.js";
import removeStopWords from "./src/TextProcessing/stopWordRemover.js";
var str = "Hello World Café";

//console.log("lower case:", lowerCaseRes);

//console.log("unicode normalize:", lowerCaseRes);
const testSentences = [
  "Node.js uses an event loop.",
  "C++ and C# are statically typed, unlike Python.",
  "Call useEffect() inside your component.",
  "Array.prototype.map() returns a new array.",
  "Check the docs at https://react.dev for details.",
  "Contact us at user@example.com for support.",
  "Hello. This is a normal sentence, with commas.",
  "Update your package.json before running npm install.",
];

for (const sentence of testSentences) {
  console.log(`\nINPUT:  ${sentence}`);
  var lowerCaseRes = lowerCase(sentence);
  console.log("Lowercase", lowerCase(lowerCaseRes));
  var unicodeNormalizeRes = unicodeNormalize(lowerCaseRes);
  console.log("unicode Normalisation", unicodeNormalize(unicodeNormalizeRes));
  console.log(
    "TOKENS:",

    lexer(unicodeNormalizeRes).map((t) => `${t.value} (${t.type})`),
  );
  const tokens = lexer(unicodeNormalizeRes);
  console.log(
    "TOKENS after Stop word removal:",
    removeStopWords(tokens).map((t) => `${t.value} (${t.type})`),
  );
}
