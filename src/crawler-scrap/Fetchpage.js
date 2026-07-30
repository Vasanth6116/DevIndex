import axios from "axios";

/**
 * fetchPage.js
 *
 * The simplest possible version: given a URL, return the raw HTML string.
 * No retries, no rate limiting, no robots.txt check yet — those come once
 * this base case is proven to work against a real page.
 */
export default async function fetchPage(url) {
  const response = await axios.get(url, {
    // Identify ourselves honestly, per CRAWLER.md's ethical crawling section —
    // never pretend to be a browser.
    headers: {
      "User-Agent": "DevIndexBot/0.1 (learning project; contact: vasanthjayaraman6@gmail.com)",
    },
    timeout: 10000, // 10 seconds — fail fast rather than hang forever on a slow/dead page
  });

  return response.data; // raw HTML as a string
}