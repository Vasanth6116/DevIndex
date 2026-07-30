import * as cheerio from "cheerio";

// Elements that are almost never part of the actual content, regardless
// of which site we're on — removed unconditionally, first.
const NOISE_SELECTORS = ["nav", "footer", "header", "script", "style", "aside", ".sidebar", ".advertisement", ".ad"];

// Common "this is the real content" containers, tried in order.
// Different doc sites use different conventions (Docusaurus, Jekyll, custom),
// so we try several and use whichever one actually has substantial text.
const CONTENT_SELECTORS = ["article", "main", ".content", "#main-content", ".markdown-body", ".post-content"];

/**
 * extractContent.js
 *
 * Input:  raw HTML string (from fetchPage.js)
 * Output: clean plain text — the article/doc body only, noise stripped.
 *
 * This is a heuristic, not a perfect solution — per CRAWLER.md §2.7, different
 * sites structure their pages differently, and no single selector list handles
 * every site. Known failures should be handled with per-domain config overrides
 * later, not by trying to build one selector list that handles everything.
 */
export default function extractContent(rawHtml) {
  const $ = cheerio.load(rawHtml);

  // Strip noise FIRST, regardless of where the real content ends up being found —
  // this way even the fallback (Section below) doesn't accidentally include nav/footer text.
  NOISE_SELECTORS.forEach((selector) => $(selector).remove());

  // Try each known content container, use the first one with substantial text.
  // The ">100 characters" check guards against selectors that technically exist
  // on the page but are empty or trivially short (e.g., an empty <main> wrapper).
  for (const selector of CONTENT_SELECTORS) {
    const element = $(selector);
    if (element.length > 0 && element.text().trim().length > 100) {
      return cleanWhitespace(element.text());
    }
  }

  // Fallback: none of the known containers matched — just take the whole body.
  // This is a deliberately crude fallback, documented as a known limitation.
  return cleanWhitespace($("body").text());
}

function cleanWhitespace(text) {
  return text.replace(/\s+/g, " ").trim();
}