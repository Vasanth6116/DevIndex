// // /**
// //  * urlNormalizer.js
// //  *
// //  * Per CRAWLER.md §2.4 — without normalization, the same page reached via
// //  * slightly different URLs (trailing slash, tracking params, http vs https,
// //  * different casing) gets treated as different pages, wasting crawl effort
// //  * and polluting the index with duplicate content.
// //  *
// //  * INPUT:  a raw URL string, and (for relative links) the base URL it was found on
// //  * OUTPUT: a normalized, canonical URL string
// //  */

// // // Common tracking/analytics query params that don't change the actual content
// // // of a page — strip these before comparing URLs for equality.
// // const TRACKING_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "fbclid", "gclid"];

// // export default function normalizeUrl(rawUrl, baseUrl = null) {
// //   // Resolve relative URLs (e.g., "/docs/getting-started") to absolute ones,
// //   // using the page they were found on as the base.
// //   const urlObj = baseUrl ? new URL(rawUrl, baseUrl) : new URL(rawUrl);

// //   // Lowercase the host — "React.dev" and "react.dev" are the same domain.
// //   urlObj.hostname = urlObj.hostname.toLowerCase();

// //   // Strip tracking params — they don't change what content the page serves.
// //   for (const param of TRACKING_PARAMS) {
// //     urlObj.searchParams.delete(param);
// //   }

// //   // Sort remaining query params alphabetically — "?b=2&a=1" and "?a=1&b=2"
// //   // are the same request, but would look like different strings otherwise.
// //   urlObj.searchParams.sort();

// //   // Remove the trailing slash from the path, EXCEPT when the path is just "/"
// //   // (the root) — "/docs/" and "/docs" are the same page, but "/" must stay "/".
// //   if (urlObj.pathname.length > 1 && urlObj.pathname.endsWith("/")) {
// //     urlObj.pathname = urlObj.pathname.slice(0, -1);
// //   }

// //   // Remove URL fragments (#section-anchor) — these refer to a spot on the
// //   // SAME page, not a different page, so they shouldn't affect deduplication.
// //   urlObj.hash = "";

// //   return urlObj.toString();
// // }
// /**
//  * urlNormalizer.js
//  *
//  * Per CRAWLER.md §2.4 — without normalization, the same page reached via
//  * slightly different URLs (trailing slash, tracking params, http vs https,
//  * different casing) gets treated as different pages, wasting crawl effort
//  * and polluting the index with duplicate content.
//  *
//  * INPUT:  a raw URL string, and (for relative links) the base URL it was found on
//  * OUTPUT: a normalized, canonical URL string
//  */

// // Common tracking/analytics query params that don't change the actual content
// // of a page — strip these before comparing URLs for equality.
// const TRACKING_PARAMS = [
//   "utm_source",
//   "utm_medium",
//   "utm_campaign",
//   "utm_term",
//   "utm_content",
//   "ref",
//   "fbclid",
//   "gclid",
// ];

// /**
//  * prepareBaseForResolution()
//  *
//  * WHY THIS EXISTS (bug fix, see PROJECT_STATUS handoff / nodejs.org crawl
//  * failure): normalizeUrl() deliberately strips trailing slashes for
//  * DEDUPLICATION purposes ("/docs/" and "/docs" are the same page). But
//  * crawlDomain.js reuses that same already-normalized (deslashed) URL as the
//  * BASE for resolving relative links found on that page via extractLinks().
//  *
//  * Per the WHATWG URL spec, a base URL's last path segment is treated as a
//  * FILE unless the path ends in "/", meaning relative resolution REPLACES
//  * that last segment instead of appending under it:
//  *
//  *   new URL("assert.html", "https://nodejs.org/en/docs")
//  *     → https://nodejs.org/en/assert.html   ❌ wrong — "docs" got replaced
//  *
//  *   new URL("assert.html", "https://nodejs.org/en/docs/")
//  *     → https://nodejs.org/en/docs/assert.html   ✅ correct
//  *
//  * So deduplication and resolution need DIFFERENT representations of the
//  * same URL. This function produces the resolution-safe form, used ONLY
//  * internally, right before resolving — it never leaks out as the returned
//  * canonical URL, so dedup behavior (trailing slash stripped) is unaffected.
//  *
//  * Heuristic: if the last path segment has no "." (no file extension) and
//  * the path doesn't already end in "/", treat it as a directory and append
//  * "/" before resolving. Paths that already look like files (e.g. "/foo.html")
//  * are left alone, since replacing the filename on resolution is correct there.
//  */
// function prepareBaseForResolution(baseUrl) {
//   const urlObj = new URL(baseUrl);
//   const lastSegment = urlObj.pathname.split("/").pop();
//   const hasFileExtension = lastSegment.includes(".");

//   if (!urlObj.pathname.endsWith("/") && !hasFileExtension) {
//     urlObj.pathname += "/";
//   }

//   return urlObj.toString();
// }

// export default function normalizeUrl(rawUrl, baseUrl = null) {
//   // Resolve relative URLs (e.g., "/docs/getting-started") to absolute ones,
//   // using the page they were found on as the base. The base is prepared
//   // first (see prepareBaseForResolution above) so a previously-deslashed
//   // "directory-like" URL (e.g. "https://nodejs.org/en/docs") doesn't cause
//   // relative hrefs to resolve one level too shallow.
//   const resolvedBase = baseUrl ? prepareBaseForResolution(baseUrl) : null;
//   const urlObj = resolvedBase ? new URL(rawUrl, resolvedBase) : new URL(rawUrl);

//   // Lowercase the host — "React.dev" and "react.dev" are the same domain.
//   urlObj.hostname = urlObj.hostname.toLowerCase();

//   // Strip tracking params — they don't change what content the page serves.
//   for (const param of TRACKING_PARAMS) {
//     urlObj.searchParams.delete(param);
//   }

//   // Sort remaining query params alphabetically — "?b=2&a=1" and "?a=1&b=2"
//   // are the same request, but would look like different strings otherwise.
//   urlObj.searchParams.sort();

//   // Remove the trailing slash from the path, EXCEPT when the path is just "/"
//   // (the root) — "/docs/" and "/docs" are the same page, but "/" must stay "/".
//   if (urlObj.pathname.length > 1 && urlObj.pathname.endsWith("/")) {
//     urlObj.pathname = urlObj.pathname.slice(0, -1);
//   }

//   // Remove URL fragments (#section-anchor) — these refer to a spot on the
//   // SAME page, not a different page, so they shouldn't affect deduplication.
//   urlObj.hash = "";

//   return urlObj.toString();
// }
/**
 * urlNormalizer.js
 *
 * Per CRAWLER.md §2.4 — without normalization, the same page reached via
 * slightly different URLs (trailing slash, tracking params, http vs https,
 * different casing) gets treated as different pages, wasting crawl effort
 * and polluting the index with duplicate content.
 *
 * INPUT:  a raw URL string, and (for relative links) the base URL it was found on
 * OUTPUT: a normalized, canonical URL string
 */

// Common tracking/analytics query params that don't change the actual content
// of a page — strip these before comparing URLs for equality.
const TRACKING_PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "ref", "fbclid", "gclid"];

/**
 * prepareBaseForResolution()
 *
 * WHY THIS EXISTS (bug fix, see PROJECT_STATUS handoff / nodejs.org crawl
 * failure): normalizeUrl() deliberately strips trailing slashes for
 * DEDUPLICATION purposes ("/docs/" and "/docs" are the same page). But
 * crawlDomain.js reuses that same already-normalized (deslashed) URL as the
 * BASE for resolving relative links found on that page via extractLinks().
 *
 * Per the WHATWG URL spec, a base URL's last path segment is treated as a
 * FILE unless the path ends in "/", meaning relative resolution REPLACES
 * that last segment instead of appending under it:
 *
 *   new URL("assert.html", "https://nodejs.org/en/docs")
 *     → https://nodejs.org/en/assert.html   ❌ wrong — "docs" got replaced
 *
 *   new URL("assert.html", "https://nodejs.org/en/docs/")
 *     → https://nodejs.org/en/docs/assert.html   ✅ correct
 *
 * So deduplication and resolution need DIFFERENT representations of the
 * same URL. This function produces the resolution-safe form, used ONLY
 * internally, right before resolving — it never leaks out as the returned
 * canonical URL, so dedup behavior (trailing slash stripped) is unaffected.
 *
 * Heuristic: if the last path segment has no "." (no file extension) and
 * the path doesn't already end in "/", treat it as a directory and append
 * "/" before resolving. Paths that already look like files (e.g. "/foo.html")
 * are left alone, since replacing the filename on resolution is correct there.
 */
function prepareBaseForResolution(baseUrl) {
  const urlObj = new URL(baseUrl);
  const lastSegment = urlObj.pathname.split("/").pop();
  const hasFileExtension = lastSegment.includes(".");

  if (!urlObj.pathname.endsWith("/") && !hasFileExtension) {
    urlObj.pathname += "/";
  }

  return urlObj.toString();
}

export default function normalizeUrl(rawUrl, baseUrl = null) {
  // Resolve relative URLs (e.g., "/docs/getting-started") to absolute ones,
  // using the page they were found on as the base. The base is prepared
  // first (see prepareBaseForResolution above) so a previously-deslashed
  // "directory-like" URL (e.g. "https://nodejs.org/en/docs") doesn't cause
  // relative hrefs to resolve one level too shallow.
  const resolvedBase = baseUrl ? prepareBaseForResolution(baseUrl) : null;
  const urlObj = resolvedBase ? new URL(rawUrl, resolvedBase) : new URL(rawUrl);

  // Lowercase the host — "React.dev" and "react.dev" are the same domain.
  urlObj.hostname = urlObj.hostname.toLowerCase();

  // Strip tracking params — they don't change what content the page serves.
  for (const param of TRACKING_PARAMS) {
    urlObj.searchParams.delete(param);
  }

  // Sort remaining query params alphabetically — "?b=2&a=1" and "?a=1&b=2"
  // are the same request, but would look like different strings otherwise.
  urlObj.searchParams.sort();

  // Remove the trailing slash from the path, EXCEPT when the path is just "/"
  // (the root) — "/docs/" and "/docs" are the same page, but "/" must stay "/".
  if (urlObj.pathname.length > 1 && urlObj.pathname.endsWith("/")) {
    urlObj.pathname = urlObj.pathname.slice(0, -1);
  }

  // Remove URL fragments (#section-anchor) — these refer to a spot on the
  // SAME page, not a different page, so they shouldn't affect deduplication.
  urlObj.hash = "";

  return urlObj.toString();
}