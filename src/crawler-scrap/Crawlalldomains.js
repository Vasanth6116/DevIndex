import fs from "fs";
import crawlDomain from "./crawlDomain.js";

/**
 * crawlAllDomains.js
 *
 * Reads config/whitelist.json and runs crawlDomain() once per entry.
 * Deliberately SEQUENTIAL, not parallel — even though each domain has its
 * own independent rate limit, running them one at a time keeps this first
 * multi-domain version simple to reason about and debug. Parallelizing
 * across domains (each with its own rate limiter) is a reasonable future
 * improvement once this sequential version is proven correct.
 *
 * OUTPUT: array of ALL crawled pages across every whitelisted domain,
 * each tagged with the sourceType from the config — no more hardcoding.
 */
export default async function crawlAllDomains(configPath = "./config/whitelist.json") {
  const whitelist = JSON.parse(fs.readFileSync(configPath, "utf-8"));
  const allResults = [];

  for (const entry of whitelist) {
    console.log(`\n=== Crawling ${entry.domain} ===`);

    try {
      const pages = await crawlDomain(entry.seedUrl, {
        allowedDomain: entry.domain,
        maxPages: entry.maxPages,
        sourceType: entry.sourceType,
      });
      allResults.push(...pages);
    } catch (error) {
      // One domain failing entirely (e.g., site down, DNS error) must not
      // stop the other whitelisted domains from being crawled — same
      // failure-isolation principle as single-page failures within a domain.
      console.warn(`Failed to crawl ${entry.domain} entirely: ${error.message}`);
    }
  }

  return allResults;
}