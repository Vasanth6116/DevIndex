import * as cheerio from "cheerio";
import normalizeUrl from "./urlNormalizer.js";

// Links that aren't real page-to-page navigation — never worth enqueueing.
const NON_CRAWLABLE_PREFIXES = ["#", "javascript:", "mailto:", "tel:"];

/**
 * linkExtractor.js
 *
 * INPUT:  rawHtml (string, from fetchPage.js) and pageUrl (the URL this HTML
 *         was fetched from — needed as the base for resolving relative links
 *         like href="/docs/getting-started").
 * OUTPUT: array of normalized, absolute, deduplicated URLs found on the page.
 *
 * Deliberately does NOT filter by domain/whitelist here — that's a decision
 * for the crawl queue (Step 4), not this module. This module's only job is
 * "what links exist on this page," kept separate from "which of them are we
 * ALLOWED to crawl," the same separation-of-concerns principle used
 * throughout this project (e.g., phraseQuery.js vs phraseSearch.js).
 */
export default function extractLinks(rawHtml, pageUrl) {
  const $ = cheerio.load(rawHtml);
  const foundLinks = new Set(); // Set for automatic within-page dedup

  $("a[href]").each((_, element) => {
    const href = $(element).attr("href").trim();

    if (!href || NON_CRAWLABLE_PREFIXES.some((prefix) => href.startsWith(prefix))) {
      return; // skip empty hrefs, anchors, mailto/tel/javascript links
    }

    try {
      const normalized = normalizeUrl(href, pageUrl);
      foundLinks.add(normalized);
    } catch (error) {
      // Malformed href (rare, but real pages sometimes have broken markup) —
      // skip it rather than crashing the whole extraction over one bad link.
      console.warn(`Skipping malformed link "${href}" on ${pageUrl}: ${error.message}`);
    }
  });

  return Array.from(foundLinks);
}