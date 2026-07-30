// import normalizeUrl from "./urlNormalizer.js";
// import extractLinks from "./linkExtractor.js";
// import fetchPage from "./fetchPage.js";
// import isAllowed from "./robotsCheck.js";
// import generateContentHash from "./contentHasher.js";

// import { saveRawPage } from "./crawlRepository.js";
// import { RateLimiter } from "./rateLimiter.js";
// import { isAllowedDomain } from "./isAllowedDomain.js";
// import retryRequest from "./retryRequest.js";
import { normalizeUrl } from "./urlNormalizer.js";
import { extractLinks } from "./linkExtractor.js";
import { fetchPage } from "./fetchPage.js";
import { isAllowed } from "./robotsCheck.js";
import { generateContentHash } from "./contentHasher.js";

import { saveRawPage, findByUrl, markUnchanged } from "./crawlRepository.js";
import { RateLimiter } from "./rateLimiter.js";
import { isAllowedDomain } from "./isAllowedDomain.js";
import { retryRequest } from "./retryRequest.js";
export async function crawlDomain(source) {
  // ----------------------------------------------------
  // Queue
  // ----------------------------------------------------
  const queue = [source.seedUrl];
  const queued = new Set([source.seedUrl]);

  // ----------------------------------------------------
  // Visited URLs
  // ----------------------------------------------------
  const visited = new Set();

  // ----------------------------------------------------
  // Rate Limiter
  // ----------------------------------------------------
  const rateLimiter = new RateLimiter(source.crawlPolicy.requestsPerSecond);

  // ----------------------------------------------------
  // Crawl Statistics
  // ----------------------------------------------------
  const stats = {
    crawled: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    failed: 0,
  };
  console.log("Max Pages:", source.crawlPolicy.maxPages);
  // ----------------------------------------------------
  // Crawl Loop
  // ----------------------------------------------------
  while (queue.length > 0 && visited.size < source.crawlPolicy.maxPages) {
    const currentUrl = queue.shift();
    console.log({
      visited: visited.size,
      queue: queue.length,
      current: currentUrl,
    });
    queued.delete(currentUrl);

    const normalizedUrl = normalizeUrl(currentUrl);

    // Already crawled
    if (visited.has(normalizedUrl)) {
      continue;
    }
    visited.add(normalizedUrl);
    // Outside whitelist
    if (!isAllowedDomain(normalizedUrl, source.allowedDomains)) {
      console.warn(`[DOMAIN] Skipping ${normalizedUrl}`);
      continue;
    }

    // Robots.txt
    const allowed = await isAllowed(normalizedUrl);

    if (!allowed) {
      console.warn(`[ROBOTS] Skipping ${normalizedUrl}`);
      continue;
    }

    // Respect crawl delay
    await rateLimiter.wait(normalizedUrl);

    try {
      //--------------------------------------------------
      // Fetch Page
      //--------------------------------------------------
      //   const page = await retryRequest(
      //     () => fetchPage(normalizedUrl),
      //     source.crawlPolicy.maxRetries,
      //     source.crawlPolicy.retryDelay,
      //   );

      //   //--------------------------------------------------
      //   // Generate SHA-256
      //   //--------------------------------------------------
      //   const contentHash = generateContentHash(page.rawHtml);

      //   //--------------------------------------------------
      //   // Prepare Mongo Document
      //   //--------------------------------------------------
      //   const pageData = {
      //     url: normalizedUrl,
      //     domain: new URL(normalizedUrl).hostname,
      //     sourceType: source.sourceType,

      //     rawHtml: page.rawHtml,
      //     httpStatus: page.httpStatus,

      //     lastModifiedHeader: page.headers["last-modified"] ?? null,

      //     etag: page.headers.etag ?? null,

      //     contentHash,

      //     crawledAt: new Date(),

      //     lastCrawlError: null,
      //   };

      //   //--------------------------------------------------
      //   // Save into MongoDB
      //   //--------------------------------------------------
      //   const result = await saveRawPage(pageData);

      //   stats.crawled++;

      //   switch (result.status) {
      //     case "created":
      //       stats.created++;
      //       break;

      //     case "updated":
      //       stats.updated++;
      //       break;

      //     case "unchanged":
      //       stats.unchanged++;
      //       break;
      //   }

      //   //--------------------------------------------------
      //   // Mark Successfully Crawled
      //   //--------------------------------------------------
      //   visited.add(normalizedUrl);

      //   //--------------------------------------------------
      //   // Extract Links
      //   //--------------------------------------------------
      //   const links = extractLinks(page.rawHtml, normalizedUrl);

      //   //--------------------------------------------------
      //   // Queue New Links
      //   //--------------------------------------------------
      //   for (const link of links) {
      //     const normalizedLink = normalizeUrl(link);

      //     if (!isAllowedDomain(normalizedLink, source.allowedDomains)) {
      //       continue;
      //     }

      //     if (visited.has(normalizedLink)) {
      //       continue;
      //     }

      //     if (queued.has(normalizedLink)) {
      //       continue;
      //     }

      //     queue.push(normalizedLink);
      //     queued.add(normalizedLink);

      //   }
      //--------------------------------------------------
      // Get existing page (for conditional crawling)
      //--------------------------------------------------
      const existingPage = await findByUrl(normalizedUrl);

      //--------------------------------------------------
      // Fetch Page
      //--------------------------------------------------
      const page = await retryRequest(
        () =>
          fetchPage(normalizedUrl, {
            etag: existingPage?.etag,
            lastModified: existingPage?.lastModifiedHeader,
          }),
        source.crawlPolicy.maxRetries,
        source.crawlPolicy.retryDelay,
      );

      //--------------------------------------------------
      // 304 Not Modified
      //--------------------------------------------------
      //   if (page.httpStatus === 304) {
      //     existingPage.crawledAt = new Date();
      //     existingPage.lastCrawlError = null;

      //     await existingPage.save();

      //     stats.crawled++;
      //     stats.unchanged++;

      //     visited.add(normalizedUrl);

      //     continue;
      //   }
      if (page.httpStatus === 304) {
        await markUnchanged(normalizedUrl);

        stats.crawled++;
        stats.unchanged++;

        visited.add(normalizedUrl);

        continue;
      }

      //--------------------------------------------------
      // Generate SHA-256
      //--------------------------------------------------
      const contentHash = generateContentHash(page.rawHtml);

      //--------------------------------------------------
      // Prepare Mongo Document
      //--------------------------------------------------
      const pageData = {
        url: normalizedUrl,
        domain: new URL(normalizedUrl).hostname,
        sourceType: source.sourceType,

        rawHtml: page.rawHtml,
        httpStatus: page.httpStatus,

        lastModifiedHeader: page.headers["last-modified"] ?? null,

        etag: page.headers.etag ?? null,

        contentHash,

        crawledAt: new Date(),

        lastCrawlError: null,
      };

      //--------------------------------------------------
      // Save into MongoDB
      //--------------------------------------------------
      const result = await saveRawPage(pageData);

      stats.crawled++;

      switch (result.status) {
        case "created":
          stats.created++;
          break;

        case "updated":
          stats.updated++;
          break;

        case "unchanged":
          stats.unchanged++;
          break;
      }

      //--------------------------------------------------
      // Mark Successfully Crawled
      //--------------------------------------------------
      visited.add(normalizedUrl);
      console.log("Visited after add:", visited.size);
      //--------------------------------------------------
      // Extract Links
      //--------------------------------------------------
      const links = extractLinks(page.rawHtml, normalizedUrl);

      //--------------------------------------------------
      // Queue New Links
      //--------------------------------------------------
      for (const link of links) {
        const normalizedLink = normalizeUrl(link, normalizedUrl);

        if (!normalizedLink) {
          continue;
        }
        if (!isAllowedDomain(normalizedLink, source.allowedDomains)) {
          continue;
        }

        if (visited.has(normalizedLink)) {
          continue;
        }

        if (queued.has(normalizedLink)) {
          continue;
        }

        queue.push(normalizedLink);
        queued.add(normalizedLink);
      }
    } catch (error) {
      console.error(error);
      console.error(`[FAILED] ${normalizedUrl}: ${error.message}`);

      stats.failed++;

      await saveRawPage({
        url: normalizedUrl,
        domain: new URL(normalizedUrl).hostname,
        sourceType: source.sourceType,

        rawHtml: null,
        httpStatus: null,

        lastModifiedHeader: null,
        etag: null,

        contentHash: null,

        crawledAt: new Date(),

        lastCrawlError: error.message,
      });
    }
  }
  console.log("Visited:", visited.size);
  console.log("Queue:", queue.length);
  console.log(stats);
  return stats;
}
