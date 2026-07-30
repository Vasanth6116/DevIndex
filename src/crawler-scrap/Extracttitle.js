import * as cheerio from "cheerio";

/**
 * extractTitle.js
 *
 * Replaces a naive regex-based title extraction that had two real bugs,
 * both observed on real crawled react.dev pages:
 *
 * BUG 1: A whole-document regex `/<title>(.*?)<\/title>/i` matches the FIRST
 * <title> tag anywhere in the raw HTML — including inline SVG icons, which
 * commonly carry a <title> for screen-reader accessibility. This produced
 * garbage like "- This feature is available in the latest Canary version
 * of React" (an SVG tooltip, not a page title) on the /reference/react page.
 *
 * BUG 2: react.dev uses React 18 streaming SSR — some pages set their real
 * title via JavaScript after the initial HTML stream, so the raw fetched
 * HTML has no usable <title> content at all. No amount of clever parsing
 * recovers text that was never in the raw HTML in the first place.
 *
 * FIX: prefer <meta property="og:title">. Sites deliberately keep Open
 * Graph tags stable and crawler-friendly (Twitter/Facebook/Slack link
 * previews depend on them), making it a more reliable signal than <title>
 * on JS-heavy sites. Fall back to a HEAD-scoped title (avoiding the SVG
 * collision from Bug 1), then an unscoped title, then "(untitled)".
 */
export default function extractTitle(rawHtml) {
  const $ = cheerio.load(rawHtml);

  const ogTitle = $('meta[property="og:title"]').attr("content");
  if (ogTitle && ogTitle.trim()) return ogTitle.trim();

  // Scoped to <head> specifically — NOT a bare $("title"), which would also
  // match <title> elements inside <svg> tags anywhere in the body.
  const headTitle = $("head > title").first().text().trim();
  if (headTitle) return headTitle;

  const anyTitle = $("title").first().text().trim();
  return anyTitle || "(untitled)";
}