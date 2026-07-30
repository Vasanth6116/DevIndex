import isAllowedToCrawl from "../src/Crawler/robotsCheck.js";

const testUrls = [
  "https://react.dev/learn/synchronizing-with-effects",
  "https://developer.mozilla.org/en-US/docs/Web/JavaScript",
  // A path that's commonly disallowed on many sites — checking the LOGIC works,
  // not asserting any specific site's actual rules (those can change over time).
  "https://developer.mozilla.org/en-US/search",
];

for (const url of testUrls) {
  const allowed = await isAllowedToCrawl(url);
  console.log(`${allowed ? "✅ ALLOWED" : "❌ DISALLOWED"}  —  ${url}`);
}