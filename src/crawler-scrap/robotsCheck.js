import axios from "axios";
import robotsParser from "robots-parser";

/**
 * robotsCheck.js
 *
 * Per CRAWLER.md §2.1 — fetch robots.txt ONCE per domain, cache the parsed
 * rules in memory, and check every candidate URL against it before crawling.
 *
 * This is a module-level cache (a plain JS Map), not a database — it only
 * needs to live for the duration of one crawl run. If the crawler process
 * restarts, the cache is rebuilt on first use, which is fine: robots.txt
 * rarely changes, and re-fetching it once per crawl run is cheap and safe.
 */
const robotsCache = new Map(); // domain -> parsed robots-parser instance

async function getRobotsForDomain(domain) {
  if (robotsCache.has(domain)) {
    return robotsCache.get(domain);
  }

  const robotsUrl = `https://${domain}/robots.txt`;

  try {
    const response = await axios.get(robotsUrl, { timeout: 5000 });
    const robots = robotsParser(robotsUrl, response.data);
    robotsCache.set(domain, robots);
    return robots;
  } catch (error) {
    // If robots.txt doesn't exist (404) or fails to fetch, the conservative,
    // honest default is to ASSUME EVERYTHING IS ALLOWED — most sites without
    // a robots.txt genuinely don't restrict crawlers. We still cache this
    // "no restrictions" result so we don't re-fetch a 404 on every single page.
    console.warn(`Could not fetch robots.txt for ${domain} (${error.message}) — assuming no restrictions.`);
    robotsCache.set(domain, null);
    return null;
  }
}

/**
 * INPUT:  a full URL you want to check ("https://react.dev/learn/hooks")
 * OUTPUT: true if crawling this URL is allowed, false if disallowed
 */
export default async function isAllowedToCrawl(url, userAgent = "DevIndexBot") {
  const domain = new URL(url).hostname;
  const robots = await getRobotsForDomain(domain);

  if (!robots) return true; // no robots.txt found — treat as unrestricted

  return robots.isAllowed(url, userAgent) ?? true;
  // per robots-parser's own docs: isAllowed() can return undefined for
  // ambiguous cases — defaulting to true (allowed) rather than silently
  // blocking a page for an unclear reason.
}