import fs from "fs";
import crawlAllDomains from "../src/Crawler/crawlAllDomains.js";

const allPages = await crawlAllDomains();

console.log(
  `\n\n=== TOTAL: ${allPages.length} pages crawled across all whitelisted domains ===\n`,
);

// Group and report per domain, so you can eyeball whether each site behaved
// as expected (some may return fewer pages than maxPages if links ran out,
// robots.txt disallowed paths, or some pages failed to fetch).
const byDomain = {};
for (const page of allPages) {
  byDomain[page.domain] = (byDomain[page.domain] || 0) + 1;
}
console.log("Pages per domain:", byDomain);

fs.mkdirSync("./crawled-data", { recursive: true });
allPages.forEach((page, i) => {
  const safeDomain = page.domain.replace(/\./g, "-");
  fs.writeFileSync(
    `./crawled-data/${safeDomain}-${i + 1}.json`,
    JSON.stringify(page, null, 2),
  );
});

console.log(`\nSaved ${allPages.length} pages to ./crawled-data/`);
