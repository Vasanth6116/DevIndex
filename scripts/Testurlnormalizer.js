import { normalizeUrl } from "../src/crawler/Urlnormalizer.js";

// const testCases = [
//   // [input, baseUrl or null, description]
//   ["https://React.dev/learn/", null, "uppercase host + trailing slash"],
//   [
//     "https://react.dev/learn",
//     null,
//     "same page, no trailing slash (should match above)",
//   ],
//   [
//     "https://react.dev/learn?utm_source=twitter&utm_medium=social",
//     null,
//     "tracking params should be stripped",
//   ],
//   ["https://react.dev/learn#useEffect", null, "fragment should be stripped"],
//   ["https://react.dev/", null, "root path should KEEP its single slash"],
//   [
//     "/docs/getting-started",
//     "https://nodejs.org/en/",
//     "relative URL resolved against base",
//   ],
//   [
//     "https://react.dev/learn?b=2&a=1",
//     null,
//     "params should be sorted for consistent comparison",
//   ],
// ];

// for (const [input, base, description] of testCases) {
//   const result = normalizeUrl(input, base);
//   console.log(`${description}`);
//   console.log(`  input:  ${input}${base ? ` (base: ${base})` : ""}`);
//   console.log(`  output: ${result}\n`);
// }

// The real test: do these two different-looking URLs normalize to the SAME string?
// const a = normalizeUrl("https://React.dev/learn/?utm_source=twitter#top");
// const b = normalizeUrl("https://react.dev/learn");
const a = normalizeUrl("../learn", "https://react.dev/reference/react");
const b = normalizeUrl("/docs", "https://react.dev/reference/react");
console.log("Do these two match after normalization?", a === b);
console.log(" ", a);
console.log(" ", b);
