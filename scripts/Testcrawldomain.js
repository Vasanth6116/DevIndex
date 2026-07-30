import fs from "fs";
import crawlDomain from "../src/Crawler/crawlDomain.js";

// Start small — a real site, but a low page count so you can actually read
// through everything it fetched and sanity-check it by eye.
const seedUrl = "https://react.dev/learn";

const results = await crawlDomain(seedUrl, {
  allowedDomain: "react.dev",
  maxPages: 5, // deliberately tiny for this first real test
});

console.log(`\nCrawled ${results.length} pages.\n`);

results.forEach((page, i) => {
  console.log(`${i + 1}. ${page.title}`);
  console.log(`   ${page.url}`);
  console.log(`   Content preview: ${page.content.slice(0, 150)}...\n`);
});

// Save each crawled page in the SAME shape as your sample-data/*.json files,
// so loadData.js, pipeline.js, and buildIndex.js need ZERO changes to use this.
fs.mkdirSync("./crawled-data", { recursive: true });
results.forEach((page, i) => {
  fs.writeFileSync(
    `./crawled-data/crawled-${i + 1}.json`,
    JSON.stringify(page, null, 2)
  );
});
console.log(`Saved ${results.length} pages to ./crawled-data/`);