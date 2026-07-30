import fetchPage from "./fetchPage.js";
import extractContent from "./extractContent.js";
import extractTitle from "./extractTitle.js";
import extractLinks from "./linkExtractor.js";
import isAllowedToCrawl from "./robotsCheck.js";
import normalizeUrl from "./urlNormalizer.js";

const DELAY_BETWEEN_REQUESTS_MS = 1000; // per CRAWLER.md §4.1 — max 1 request/second per host

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * crawlDomain.js
 *
 * A deliberately simple BFS crawler for ONE domain, using plain in-memory
 * data structures (array queue, Set for visited) instead of BullMQ/Redis.
 * This is the "prove the logic works" version — per CRAWLER.md's own
 * philosophy of not reaching for heavier infrastructure before a simpler
 * version has proven itself. Upgrading to BullMQ/Redis later means swapping
 * out the queue/dedup mechanism, NOT rewriting this crawl logic.
 *
 * INPUT:
 *   seedUrl   — where to start crawling
 *   options.allowedDomain — restrict crawling to this domain only (safety:
 *               prevents accidentally wandering off to github.com, mdn, etc.
 *               via outbound links found on the seed domain's pages)
 *   options.maxPages — hard cap, so a bug or an unexpectedly large site
 *               doesn't crawl forever (or hammer a real server) unattended
 *
 * OUTPUT: array of { url, title, content } — ready to be saved the same way
 *         your sample-data/*.json files are structured, so everything
 *         downstream (loadData.js, pipeline.js, buildIndex.js) needs ZERO
 *         changes to consume real crawled pages instead of hand-typed JSON.
 */
export default async function crawlDomain(seedUrl, options = {}) {
  const allowedDomain = options.allowedDomain || new URL(seedUrl).hostname;
  const maxPages = options.maxPages || 10; // conservative default — raise once proven safe
  const sourceType = options.sourceType || "official_docs"; // now config-driven, see whitelist.json

  const queue = [normalizeUrl(seedUrl)];
  const visited = new Set();
  const crawledPages = [];

  while (queue.length > 0 && crawledPages.length < maxPages) {
    const currentUrl = queue.shift(); // FIFO = breadth-first (CRAWLER.md §2.3)

    if (visited.has(currentUrl)) continue;
    visited.add(currentUrl);

    const urlDomain = new URL(currentUrl).hostname;
    if (urlDomain !== allowedDomain) {
      console.log(`Skipping (different domain): ${currentUrl}`);
      continue;
    }

    const allowed = await isAllowedToCrawl(currentUrl);
    if (!allowed) {
      console.log(`Skipping (robots.txt disallows): ${currentUrl}`);
      continue;
    }

    try {
      console.log(`Fetching: ${currentUrl}`);
      const rawHtml = await fetchPage(currentUrl);
      const content = extractContent(rawHtml);

      crawledPages.push({
        url: currentUrl,
        title: extractTitle(rawHtml),
        content,
        sourceType,
        domain: urlDomain,
      });

      const newLinks = extractLinks(rawHtml, currentUrl);
      for (const link of newLinks) {
        if (!visited.has(link)) {
          queue.push(link);
        }
      }
    } catch (error) {
      // Per CRAWLER.md's failure-isolation requirement: one bad page must
      // never crash the whole crawl. Log it, move on to the next URL in queue.
      console.warn(`Failed to fetch ${currentUrl}: ${error.message}`);
    }

    await sleep(DELAY_BETWEEN_REQUESTS_MS); // rate limiting — before EVERY request, success or failure
  }

  return crawledPages;
}