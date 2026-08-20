# DevIndex Crawler System: Complete Interview Guide

## A Journey into the Crawler from a Web Page's Perspective

---

## 📍 Table of Contents

1. [The Big Picture](#the-big-picture)
2. [Your Journey as a Web Page](#your-journey-as-a-web-page)
3. [Each Crawler Component Explained](#each-crawler-component-explained)
4. [The Complete Data Flow](#the-complete-data-flow)
5. [Interview Talking Points](#interview-talking-points)

---

## 🎯 The Big Picture

### What is the DevIndex Crawler?

The DevIndex Crawler is a **web scraping system** designed to:

- Discover and download web pages from multiple documentation sources (React, Node.js, MDN, etc.)
- Intelligently handle robots.txt restrictions
- Detect duplicate content using hashing
- Store pages in MongoDB for later indexing and searching
- Respect server load with rate limiting
- Retry failed requests with exponential backoff

### The Crawler Architecture (High Level)

```
┌─────────────────────────────────────────────────────┐
│          Start: crawlAllDomains.js                  │
│  (Entry point - connects DB, loads config)          │
└────────────┬────────────────────────────────────────┘
             │
             ▼
┌─────────────────────────────────────────────────────┐
│  For each source (React, Node.js, etc)              │
│  Call crawlDomain.js (the orchestrator)             │
└────────────┬────────────────────────────────────────┘
             │
    ┌────────┴───────┬───────────┬─────────┬────────┐
    ▼                ▼           ▼         ▼        ▼
  Fetch         Check        Extract   Store      Rate
  Page          Robots.txt   Links     Data       Limit
```

---

## 🌐 Your Journey as a Web Page

### **Stage 1: Discovery (The Entry)**

**You exist somewhere on the internet:** https://react.dev/learn/describing-the-ui

**The crawler wakes up:**

```javascript
// File: crawlAllDomains.js (line 1-20)
await connectDB(); // Connects to MongoDB
const crawlSources = [
  {
    name: "React",
    seedUrl: "https://react.dev/learn", // ← YOU COULD BE HERE!
    allowedDomains: ["react.dev"],
    sourceType: "official_docs",
    crawlPolicy: {
      requestsPerSecond: 2,
      maxRetries: 3,
      retryDelay: 1000,
      maxPages: 5,
    },
  },
];
```

**What happens to you:**

- You are placed in a **queue** starting from the seed URL
- The crawler begins with the seed URL and builds outward
- Every URL discovered will eventually be processed

---

### **Stage 2: Normalization (Making You Standard)**

**File:** `urlNormalizer.js`  
**Your job here:** Get standardized so duplicates of you are recognized

**Before normalization (YOU in the wild):**

```
https://React.Dev/learn/describing-the-ui#top
https://react.dev/learn/describing-the-ui?utm_source=google
https://react.dev/learn/describing-the-ui/
```

**After normalization (STANDARDIZED YOU):**

```
https://react.dev/learn/describing-the-ui
```

**What the normalizer does:**

```javascript
export function normalizeUrl(href, baseUrl) {
  // 1. Parse the URL
  const url = new URL(href, baseUrl);

  // 2. Only crawl HTTP/HTTPS
  if (!["http:", "https:"].includes(url.protocol)) {
    return null; // ← If you're ftp://... you're rejected!
  }

  // 3. Lowercase the hostname
  url.hostname = url.hostname.toLowerCase();
  // react.Dev → react.dev

  // 4. Remove hash fragments
  url.hash = "";
  // https://example.com#top → https://example.com

  // 5. Remove tracking parameters
  const trackingParams = ["fbclid", "gclid"];
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith("utm_") || trackingParams.includes(key)) {
      url.searchParams.delete(key);
    }
  }
  // utm_source, utm_campaign, fbclid, gclid all removed

  // 6. Handle trailing slashes
  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
  }

  return url.toString();
}
```

**Interview Q: "Why normalize URLs?"**  
**Answer:** "Without normalization, the same page with different query parameters or hash fragments would be crawled multiple times, wasting resources. Normalization ensures we recognize duplicates and avoid redundant crawls."

---

### **Stage 3: Domain Check (Are You In Our List?)**

**File:** `isAllowedDomain.js`  
**Your obstacle:** "Is your domain whitelisted?"

```javascript
export function isAllowedDomain(url, allowedDomains) {
  const hostname = new URL(url).hostname.replace(/^www\./, "");

  return allowedDomains.some(
    (domain) => hostname === domain.replace(/^www\./, ""),
  );
}
```

**Example:**

```javascript
// Configuration says we only crawl these domains:
allowedDomains = ["react.dev", "nodejs.org"];

// You are: https://react.dev/learn/...
// ✅ PASS - react.dev is in the whitelist!

// If you were: https://facebook.com/something
// ❌ REJECTED - not in whitelist
```

**Why this matters:**

- Prevents the crawler from following links to unrelated sites
- Keeps the crawler focused on documentation sources
- Prevents being redirected to spam sites

---

### **Stage 4: Rate Limiting (The Patience Test)**

**File:** `ratelimiter.js`  
**Your test:** "Am I being respectful to the server?"

```javascript
export class RateLimiter {
  constructor(requestsPerSecond) {
    this.delay = 1000 / requestsPerSecond; // e.g., 500ms between requests
    this.lastRequestTimes = new Map();
  }

  async wait(url) {
    const hostname = new URL(url).hostname;
    const now = Date.now();
    const lastRequest = this.lastRequestTimes.get(hostname) ?? 0;
    const elapsed = now - lastRequest;

    if (elapsed < this.delay) {
      const waitTime = this.delay - elapsed;
      await new Promise((resolve) => setTimeout(resolve, waitTime));
      // ⏳ Sleep to respect rate limit
    }

    this.lastRequestTimes.set(hostname, Date.now());
  }
}
```

**Configuration example:**

```javascript
{
  requestsPerSecond: 2,  // Maximum 2 requests per second
  // = 500ms minimum between requests to same domain
}
```

**What happens to you:**

```
Timeline:
  09:00:00.000 - Request to react.dev ✅ (0ms wait)
  09:00:00.500 - Request to react.dev ✅ (0ms wait)
  09:00:01.000 - Request to react.dev ⏳ (500ms wait)
               - Actually fires at 09:00:01.500
  09:00:02.000 - Request to react.dev ✅ (0ms wait)
```

**Interview Q: "Why rate limiting?"**  
**Answer:** "Rate limiting is ethical web scraping. It prevents overloading servers. If we made 100 requests per second, we could crash their server or get our bot IP banned. Rate limiting ensures we're respectful neighbors on the internet."

---

### **Stage 5: Robots.txt Check (The Permission Slip)**

**File:** `robotsCheck.js`  
**Your critical test:** "Am I allowed to be crawled according to this website's rules?"

```javascript
import robotsParser from "robots-parser";

const robotsCache = new Map(); // Cache to avoid re-fetching

export async function isAllowed(url) {
  const pageUrl = new URL(url);
  const cacheKey = pageUrl.origin; // e.g., "https://react.dev"

  let robots = robotsCache.get(cacheKey);

  // If not cached, fetch robots.txt
  if (!robots) {
    const robotsUrl = new URL("/robots.txt", pageUrl).toString();
    // e.g., https://react.dev/robots.txt

    try {
      const response = await axios.get(robotsUrl);
      robots = robotsParser(robotsUrl, response.data);
      robotsCache.set(cacheKey, robots); // Cache for later
    } catch (error) {
      if (error.response?.status === 404) {
        return true; // No robots.txt = all allowed
      }
      console.warn(`Failed to fetch robots.txt for ${pageUrl.hostname}`);
      return true; // If fetch fails, assume allowed
    }
  }

  return robots.isAllowed(url, "DevIndexBot"); // Check if our bot is allowed
}
```

**Example robots.txt file (from react.dev):**

```
User-agent: *
Disallow: /admin
Disallow: /private
Allow: /public

User-agent: DevIndexBot
Allow: /
```

**Your journey through robots.txt check:**

```
You: https://react.dev/learn/describing-the-ui

Step 1: Extract origin
  → https://react.dev

Step 2: Check if robots.txt cached
  → Not cached, fetch it!

Step 3: Fetch https://react.dev/robots.txt
  → Downloaded! Parse it.

Step 4: Query robots parser
  → "Is https://react.dev/learn/describing-the-ui allowed for DevIndexBot?"

Step 5: Response
  → ✅ YES! User-agent: DevIndexBot is allowed everything
  → Continue to next stage!
```

**If you failed robots.txt check:**

```
You: https://react.dev/admin

Step 4: Query robots parser
  → "Is https://react.dev/admin allowed for DevIndexBot?"

Step 5: Response
  → ❌ NO! Disallow: /admin blocks you
  → Crawler logs: "[ROBOTS] Skipping https://react.dev/admin"
  → You never get fetched
```

**Interview Q: "How does the crawler respect robots.txt?"**  
**Answer:** "We use the robots-parser library to fetch and parse robots.txt from each domain. We check if our User-agent (DevIndexBot) is allowed to access each URL. This is cached per domain to avoid repeated fetches. If we're blocked, we skip that page. If robots.txt doesn't exist, we assume all pages are allowed."

**Interview Q: "What's the difference between robots.txt and Disallow/Allow directives?"**

```
robots.txt (at: https://example.com/robots.txt)

User-agent: *                  # Applies to ALL bots
Disallow: /admin               # Block admin section
Disallow: /private             # Block private section

User-agent: Googlebot          # Specific to Google's bot
Allow: /admin                  # But allow Google bot to see admin!

User-agent: DevIndexBot        # Specific to our bot
Allow: /                       # Allow everything

Crawl-delay: 5                 # Wait 5 seconds between requests
```

---

### **Stage 6: The Fetch (Your Extraction)**

**File:** `fetchPage.js`  
**Your moment:** "Get me from the internet!"

```javascript
import axios from "axios";

export async function fetchPage(
  url,
  { etag = null, lastModified = null } = {},
) {
  const headers = {
    "User-Agent":
      "DevIndexBot/0.1 (learning project; contact: vasanthjayaraman6@gmail.com)",
  };

  // Conditional request headers (for smart re-fetching)
  if (etag) {
    headers["If-None-Match"] = etag; // "Only send if changed since this ETag"
  }

  if (lastModified) {
    headers["If-Modified-Since"] = lastModified; // "Only send if changed since this date"
  }

  const response = await axios.get(url, {
    headers,
    timeout: 10000, // 10 second timeout

    // Don't throw error on 304 (Not Modified)
    validateStatus: (status) =>
      (status >= 200 && status < 300) || status === 304,
  });

  return {
    url,
    rawHtml: response.status === 304 ? null : response.data,
    httpStatus: response.status,
    headers: response.headers,
  };
}
```

**What actually happens to you (the web page):**

```
STEP 1: Build the request
  GET https://react.dev/learn/describing-the-ui HTTP/1.1
  User-Agent: DevIndexBot/0.1
  If-None-Match: "abc123def456"  (if you were crawled before)
  If-Modified-Since: Wed, 21 Oct 2025 07:28:00 GMT

STEP 2: Send the request to react.dev server
  🌐 Network request sent

STEP 3: Server receives and checks

  SCENARIO A: You haven't changed
    → Server: "304 Not Modified"
    → Response body: Empty (to save bandwidth!)
    → Parser: "rawHtml = null" (we already have your old version)

  SCENARIO B: You have changed
    → Server: "200 OK"
    → Response body: Full HTML (your complete content)
    → Parser: "rawHtml = <html>...</html>"

STEP 4: Return to crawler
  {
    url: "https://react.dev/learn/describing-the-ui",
    rawHtml: "<html>...</html>",  (or null if not modified)
    httpStatus: 200,               (or 304)
    headers: { etag: "...", "last-modified": "...", ... }
  }
```

**Interview Q: "What's the difference between HTTP 200 and 304?"**  
**Answer:** "200 means 'OK, here's the full content'. 304 means 'Not Modified - you already have the latest version'. Using If-None-Match (ETag) and If-Modified-Since headers is efficient because if we've already crawled you and you haven't changed, the server sends 304 instead of sending the entire HTML again. This saves bandwidth and time."

**Interview Q: "What if the fetch fails?"**  
**Answer:** "The fetch failure is caught and handled by the retryRequest wrapper. See Stage 7."

---

### **Stage 7: Retry Logic (The Safety Net)**

**File:** `retryRequest.js`  
**Your safety:** "Temporary failures don't end you!"

```javascript
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function retryRequest(operation, maxRetries, retryDelay) {
  let lastError;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation(); // Try the operation
    } catch (error) {
      lastError = error;

      console.log(`[Retry ${attempt}/${maxRetries}] ${error.message}`);

      if (attempt < maxRetries) {
        await sleep(retryDelay); // Wait before retry
      }
    }
  }

  throw lastError; // If all retries fail, throw error
}
```

**Configuration:**

```javascript
{
  maxRetries: 3,
  retryDelay: 1000  // 1 second between retries
}
```

**Your experience if fetch fails:**

```
You: https://react.dev/learn/some-page

Attempt 1 (t=0ms):
  ❌ TIMEOUT! (Server was slow)
  💤 Wait 1000ms

Attempt 2 (t=1000ms):
  ❌ 500 Server Error!
  💤 Wait 1000ms

Attempt 3 (t=2000ms):
  ✅ SUCCESS! Fetched finally!

Result: You are retrieved successfully!

---

If all 3 attempts failed:

Attempt 1: ❌ Timeout
Attempt 2: ❌ Timeout
Attempt 3: ❌ Timeout

Result: Error thrown to main loop
  "Failed after 3 retries"
  stats.failed++
  Continue to next URL
```

**Interview Q: "Why is retry logic important?"**  
**Answer:** "Network failures are temporary. A server might be slow, have a brief outage, or hit a rate limit. Retrying gives us a better chance of success. With exponential backoff and multiple retries, we can handle transient failures gracefully without giving up."

---

### **Stage 8: Content Hashing (Duplicate Detection)**

**File:** `contentHasher.js`  
**Your identity check:** "Are you different from before?"

```javascript
import crypto from "crypto";

export function generateContentHash(html) {
  const hash = crypto.createHash("sha256");
  hash.update(html);
  return hash.digest("hex");
}
```

**What happens:**

```
You: https://react.dev/learn/describing-the-ui
HTML Content: "<html><body>React Hooks...</body></html>"

SHA-256 Hash: abc123def456789abcdef123456789abcdef12345678

This hash is your "fingerprint"
```

**Why this matters:**

```
SCENARIO A: First crawl of you
  Previous hash in DB: None
  Current hash: abc123...
  Status: "created" ✨ New page!

SCENARIO B: Second crawl, you changed
  Previous hash in DB: abc123...
  Current hash: xyz789...
  Status: "updated" 🔄 Content changed!

SCENARIO C: Second crawl, you didn't change
  Previous hash in DB: abc123...
  Current hash: abc123...
  Status: "unchanged" ✅ Same as before
```

**Interview Q: "How does content hashing prevent duplicate crawls?"**  
**Answer:** "We generate a SHA-256 hash of the page's HTML. On subsequent crawls, we compare the new hash with the stored hash. If they match, we know the content hasn't changed, so we just update metadata (crawl timestamp, attempts) without processing the content again. This saves database operations and prevents index duplication."

---

### **Stage 9: Link Extraction (The Breeding Ground)**

**File:** `linkExtractor.js`  
**Your purpose:** "Find more pages to crawl!"

```javascript
import * as cheerio from "cheerio";

export function extractLinks(html) {
  const $ = cheerio.load(html); // Parse HTML
  const links = [];

  $("a").each((_, element) => {
    const href = $(element).attr("href");
    if (href) {
      links.push(href);
    }
  });

  return links;
}
```

**Example:**

```html
You are this page:
<html>
  <body>
    <h1>React Hooks</h1>
    <a href="/learn/state">Using State</a>
    <a href="/learn/effects">Effects</a>
    <a href="https://external.com/article">External Article</a>
  </body>
</html>

Extracted links: [ "/learn/state", "/learn/effects",
"https://external.com/article" ] Then these links get: 1. Normalized (relative →
absolute URLs) 2. Added to the crawl queue 3. Each will go through stages 1-9
```

**Interview Q: "What parsing library do you use and why?"**  
**Answer:** "We use Cheerio, which is like jQuery for Node.js. It parses HTML and allows CSS selectors. We simply select all `<a>` tags and extract their `href` attributes. This is fast and memory-efficient compared to loading HTML with a full browser."

---

### **Stage 10: Database Storage (Your Final Resting Place)**

**File:** `crawlRepository.js`  
**Your conclusion:** "You're saved to MongoDB!"

```javascript
import RawPage from "../db/models/RawPage.js";

export async function saveRawPage(pageData) {
  const existingPage = await RawPage.findOne({ url: pageData.url });

  // ----- SCENARIO A: First crawl -----
  if (!existingPage) {
    pageData.crawlAttempts = 1;
    const createdPage = await RawPage.create(pageData);
    return { status: "created", page: createdPage };
  }

  // ----- SCENARIO B: No content change -----
  if (existingPage.contentHash === pageData.contentHash) {
    Object.assign(existingPage, {
      httpStatus: pageData.httpStatus,
      etag: pageData.etag,
      lastModifiedHeader: pageData.lastModifiedHeader,
      crawledAt: pageData.crawledAt,
      crawlAttempts: pageData.crawlAttempts + 1,
      lastCrawlError: pageData.lastCrawlError,
    });
    await existingPage.save();
    return { status: "unchanged", page: existingPage };
  }

  // ----- SCENARIO C: Content changed -----
  const updatedPage = await RawPage.findOneAndUpdate(
    { url: pageData.url },
    { ...pageData, crawlAttempts: pageData.crawlAttempts + 1 },
    { returnDocument: "after" },
  );
  return { status: "updated", page: updatedPage };
}
```

**What gets saved to MongoDB:**

```javascript
{
  _id: ObjectId("..."),
  url: "https://react.dev/learn/describing-the-ui",
  rawHtml: "<html>...</html>",
  contentHash: "abc123def456...",
  sourceType: "official_docs",
  httpStatus: 200,
  etag: "W/\"...-gzip\"",
  lastModifiedHeader: "Wed, 21 Oct 2025 07:28:00 GMT",
  crawledAt: ISODate("2025-08-18T10:30:00.000Z"),
  crawlAttempts: 3,
  lastCrawlError: null,
  createdAt: ISODate("2025-08-15T10:30:00.000Z"),
  updatedAt: ISODate("2025-08-18T10:30:00.000Z")
}
```

**Your three possible fates:**

| Status        | What happened                | Database operation                         |
| ------------- | ---------------------------- | ------------------------------------------ |
| **created**   | You're new to us             | Insert new document                        |
| **unchanged** | You're the same as last time | Update metadata only (crawledAt, attempts) |
| **updated**   | Your content changed         | Update entire document with new HTML       |

**Interview Q: "Why track crawlAttempts?"**  
**Answer:** "crawlAttempts helps us monitor crawler health. If a page has many attempts but keeps failing, it might indicate a persistent network issue or that the page was deleted. High attempts on unchanged pages might mean we're crawling too frequently. This data helps us optimize our crawl strategy."

---

## 📁 Each Crawler Component Explained

### Summary Table

| File                 | Responsibility                              | Input                     | Output                    | Key Logic                                               |
| -------------------- | ------------------------------------------- | ------------------------- | ------------------------- | ------------------------------------------------------- |
| `crawlAllDomains.js` | Entry point, orchestrates all domain crawls | Config file               | Overall stats             | Loops through sources, aggregates results               |
| `crawlDomain.js`     | Main crawl loop for one domain              | Source config             | Domain stats              | BFS queue, visited set, applies all rules               |
| `urlNormalizer.js`   | Standardize URLs                            | Raw URL                   | Normalized URL            | Remove tracking params, fragments, lowercase, etc       |
| `isAllowedDomain.js` | Check domain whitelist                      | URL                       | Boolean                   | Regex match against allowedDomains list                 |
| `ratelimiter.js`     | Enforce request frequency limits            | URL                       | Promise (delay)           | Track last request per hostname, sleep if needed        |
| `robotsCheck.js`     | Respect robots.txt rules                    | URL                       | Boolean                   | Fetch robots.txt, cache it, check User-agent permission |
| `fetchPage.js`       | Download page HTML                          | URL + headers             | HTML response             | Use axios with User-Agent, timeout, conditional headers |
| `retryRequest.js`    | Retry failed operations                     | Operation, retries, delay | Result or error           | Exponential backoff with configurable retries           |
| `linkExtractor.js`   | Parse HTML for links                        | HTML string               | Array of URLs             | Use Cheerio to select all `<a>` tags                    |
| `contentHasher.js`   | Generate content fingerprint                | HTML string               | SHA-256 hash              | Detect content changes across crawls                    |
| `crawlRepository.js` | Save to database                            | Page data                 | MongoDB document + status | Insert/update/mark unchanged based on hash              |

---

## 🔄 The Complete Data Flow

### Flowchart: A Page's Complete Journey

```
START: crawlAllDomains()
  ↓
[Load config: seedUrl, domains, policy]
  ↓
Connect to MongoDB
  ↓
FOR each source (React, Node.js, etc):
  ├─→ crawlDomain(source)
  │    ↓
  │    Initialize:
  │    - queue = [seedUrl]
  │    - visited = new Set()
  │    - rateLimiter = RateLimiter(requestsPerSecond)
  │    ↓
  │    WHILE queue.length > 0 AND visited.size < maxPages:
  │      │
  │      ├─→ currentUrl = queue.shift()
  │      │
  │      ├─→ [STAGE 1] normalizeUrl(currentUrl)
  │      │    └─→ Returns: normalized URL or null
  │      │
  │      ├─→ [STAGE 2] Check if already visited
  │      │    └─→ If yes: continue (next URL)
  │      │
  │      ├─→ [STAGE 3] isAllowedDomain(normalizedUrl, allowedDomains)
  │      │    └─→ If false: warn and continue
  │      │
  │      ├─→ [STAGE 4] isAllowed(normalizedUrl) [robots.txt check]
  │      │    └─→ If false: warn and continue
  │      │
  │      ├─→ [STAGE 5] rateLimiter.wait(normalizedUrl)
  │      │    └─→ Delay to respect rate limit
  │      │
  │      ├─→ TRY:
  │      │
  │      │    ├─→ [STAGE 6] retryRequest(
  │      │    │              () => fetchPage(normalizedUrl),
  │      │    │              maxRetries,
  │      │    │              retryDelay
  │      │    │            )
  │      │    │    └─→ Returns: { url, rawHtml, httpStatus, headers }
  │      │    │
  │      │    ├─→ [STAGE 7] Check HTTP status
  │      │    │    ├─→ If 304: page unchanged
  │      │    │    │   └─→ markUnchanged(url)
  │      │    │    │   └─→ stats.unchanged++
  │      │    │    │   └─→ Continue to next URL
  │      │    │    │
  │      │    │    └─→ If 200: page content received
  │      │    │
  │      │    ├─→ [STAGE 8] generateContentHash(rawHtml)
  │      │    │    └─→ Returns: SHA-256 hash string
  │      │    │
  │      │    ├─→ Prepare pageData:
  │      │    │    {
  │      │    │      url: normalizedUrl,
  │      │    │      rawHtml: htmlContent,
  │      │    │      contentHash: hash,
  │      │    │      sourceType: source.sourceType,
  │      │    │      httpStatus: statusCode,
  │      │    │      etag: response.headers.etag,
  │      │    │      lastModifiedHeader: response.headers['last-modified'],
  │      │    │      crawledAt: new Date(),
  │      │    │      lastCrawlError: null
  │      │    │    }
  │      │    │
  │      │    ├─→ [STAGE 9] saveRawPage(pageData) [Database]
  │      │    │    ├─→ If new: INSERT
  │      │    │    │   └─→ stats.created++
  │      │    │    ├─→ If unchanged: UPDATE metadata only
  │      │    │    │   └─→ stats.unchanged++
  │      │    │    └─→ If changed: UPDATE full document
  │      │    │        └─→ stats.updated++
  │      │    │
  │      │    └─→ [STAGE 10] extractLinks(rawHtml)
  │      │         └─→ Returns: Array of URLs
  │      │         └─→ FOR each extracted link:
  │      │            - normalizeLink (relative → absolute)
  │      │            - If not queued and not visited:
  │      │               queue.push(link)
  │      │               queued.add(link)
  │      │
  │      └─→ CATCH error:
  │         └─→ Save error and mark failed
  │         └─→ stats.failed++
  │
  └─→ Return: stats for this domain
      {
        crawled: N,
        created: M,
        updated: K,
        unchanged: J,
        failed: L
      }

Log overall statistics
END
```

---

### Data Structure Transformations

```
Raw Web Page
├─ URL: "https://react.dev/learn/state"
├─ HTML: "<html><body>...</body></html>"
├─ Headers: { etag: "...", last-modified: "..." }
└─ Status: 200

        ↓ normalizeUrl

Normalized URL
├─ "https://react.dev/learn/state"
└─ (No tracking params, no fragment, lowercase domain)

        ↓ [Filtered by domain whitelist & robots.txt]

        ↓ fetchPage

Response Object
├─ url: "https://react.dev/learn/state"
├─ rawHtml: "<html>...</html>"
├─ httpStatus: 200
└─ headers: { etag, last-modified, ... }

        ↓ contentHasher

Content Hash
├─ "a3f8e2b1c9d4e5f7a8b9c0d1e2f3a4b5c6d7e8f9..."
└─ (SHA-256 of HTML)

        ↓ Database Query

Previous Page Record
├─ url: "https://react.dev/learn/state"
├─ contentHash: "a3f8e2b1c9d4e5f7a8b9c0d1e2f3a4b5..."
└─ crawlAttempts: 2

        ↓ Compare hashes

Decision
├─ Same hash? → "unchanged" status
└─ Different hash? → "updated" status

        ↓ saveRawPage

Saved Document
├─ _id: ObjectId
├─ url: "https://react.dev/learn/state"
├─ rawHtml: "<html>...</html>"
├─ contentHash: "a3f8e2..."
├─ sourceType: "official_docs"
├─ httpStatus: 200
├─ etag: "..."
├─ crawledAt: ISODate
├─ crawlAttempts: 3
└─ [Ready for indexing]

        ↓ linkExtractor

Discovered Links
├─ "/learn/hooks"
├─ "/learn/effects"
├─ "/learn/refs"
└─ [Added to queue for crawling]
```

---

## 🎤 Interview Talking Points

### Question 1: "Walk me through how your crawler works"

**Answer Structure:**

```
"The crawler has two main entry points: crawlAllDomains for orchestration
and crawlDomain for the actual crawling loop.

When crawlDomain starts, it initializes:
- A queue with the seed URL
- A visited set to track crawled pages
- A rate limiter for politeness
- Statistics counters

Then it enters the main loop. For each URL:

1. Normalize it (remove tracking params, fragments, lowercase)
2. Check if we've seen it before
3. Check if the domain is whitelisted
4. Check robots.txt for permission
5. Wait for rate limit
6. Fetch the page with retries
7. Generate a content hash for duplicate detection
8. Save to MongoDB (deciding if it's new/changed/unchanged)
9. Extract links and add to queue

This continues until we hit the maxPages limit or run out of queued pages."
```

### Question 2: "How do you handle robots.txt?"

**Answer:**

```
"We use the robots-parser library to respect robots.txt.

For each domain, we:
1. Fetch the robots.txt file from the root
2. Parse it with robotsParser
3. Cache it to avoid repeated fetches
4. For each URL, query the parser: 'Is this URL allowed for DevIndexBot?'
5. If the robots.txt returns 404 (doesn't exist), we assume all pages are allowed
6. If our user-agent is blocked, we skip that URL

The parser understands standard robots.txt directives like:
- User-agent
- Disallow/Allow
- Crawl-delay
- Request-rate

So if react.dev's robots.txt has 'Disallow: /admin',
we won't crawl any /admin pages."
```

### Question 3: "Why do you normalize URLs?"

**Answer:**

```
"URL normalization prevents wasting resources crawling the same page
multiple times with different parameters.

For example:
- https://react.dev/learn?utm_source=google
- https://react.dev/learn?utm_source=twitter
- https://react.dev/learn#top

All these are different URLs syntactically, but they point to the same page.

Our normalizer:
1. Removes tracking parameters (utm_*, fbclid, gclid)
2. Removes fragments (#)
3. Lowercases the hostname
4. Removes trailing slashes (except for root)
5. Removes duplicate query parameters

So all three URLs above normalize to: https://react.dev/learn

This ensures we only crawl each unique page once, saving bandwidth and
avoiding index duplication."
```

### Question 4: "How do you detect if a page has changed?"

**Answer:**

```
"We use SHA-256 content hashing to detect changes.

When we crawl a page:
1. We generate a SHA-256 hash of its HTML content
2. We store this hash in MongoDB
3. On the next crawl cycle, we generate the hash again
4. We compare the new hash to the stored hash

If they match: content is unchanged
If they differ: content has changed

Additionally, we use HTTP conditional headers:
- If-None-Match (ETag): Server sends 304 if ETag matches
- If-Modified-Since: Server sends 304 if not modified since this date

So we have two layers:
- HTTP layer: 304 response means 'don't send content, it hasn't changed'
- Application layer: Hash comparison confirms no changes to already-fetched content"
```

### Question 5: "What's the purpose of rate limiting?"

**Answer:**

```
"Rate limiting is ethical and practical.

Ethically: We're a bot accessing someone else's server. If we made 100 requests
per second to react.dev, we could DoS their server or get our IP banned. Rate
limiting shows respect.

Practically: It prevents overload and maintains a good relationship with site
owners. Most sites have rate limits anyway.

Our rate limiter:
- Takes a 'requestsPerSecond' config (e.g., 2 requests/second)
- Tracks the last request time per hostname
- Calculates required delay between requests
- Sleeps if necessary before the next request

For example, with 2 requests/second:
- Delay = 1000ms / 2 = 500ms minimum between requests
- If we try to make a request before 500ms has passed, we sleep"
```

### Question 6: "What happens if a page fetch fails?"

**Answer:**

```
"We use exponential backoff retry logic with configuration parameters.

Configuration:
- maxRetries: 3
- retryDelay: 1000ms (1 second)

Flow:
Attempt 1 (t=0ms):
  Fetch page
  If success: return result
  If fail: log error

Wait 1000ms

Attempt 2 (t=1000ms):
  Retry fetch
  If success: return result
  If fail: log error

Wait 1000ms

Attempt 3 (t=2000ms):
  Retry fetch
  If success: return result
  If fail: throw error

If all retries fail:
- We log the error
- Mark the page as failed (stats.failed++)
- Continue with next URL
- Track last error in database for debugging

This handles temporary issues like:
- Network timeouts
- Server temporary errors (500s)
- Rate limiting (429)
"
```

### Question 7: "How do you track crawl progress and statistics?"

**Answer:**

```
"We track comprehensive statistics throughout the process.

For each domain, we collect:
- crawled: Total URLs processed
- created: Pages we crawled for the first time
- updated: Pages where content changed since last crawl
- unchanged: Pages that haven't changed (only metadata updated)
- failed: Pages that couldn't be fetched after retries

Per page in MongoDB, we track:
- crawlAttempts: How many times we've tried to crawl this URL
- crawledAt: When we last successfully crawled it
- lastCrawlError: Most recent error message (if any)
- contentHash: Current hash for comparison on next crawl

We also use:
- visited Set: Prevents crawling same URL twice in one session
- queued Set: Prevents adding same URL to queue twice

At the end, we log:
- Overall statistics across all domains
- Which domains succeeded/failed
- Total pages crawled, created, updated, etc.

This data helps us understand:
- Crawler health
- Content change frequency
- Whether we need to adjust crawl frequency
- Which sources are stable vs. changing often
"
```

### Question 8: "How does the crawler discover new pages?"

**Answer:**

```
"The crawler uses breadth-first search (BFS) with a queue.

Process:
1. Start with a seed URL (configured for each source)
   - React: https://react.dev/learn
   - Node.js: https://nodejs.org/api/

2. Crawl that page and extract all links from it

3. For each extracted link:
   - Normalize it (relative → absolute URL)
   - Check if it's on an allowed domain
   - If not already queued or visited: add to queue

4. Process next URL in queue, repeat

This creates a discovery graph:
  Seed URL
    ├─ /page1 [extract links]
    │   ├─ /page1a [extract links]
    │   ├─ /page1b
    │   └─ /page1c
    ├─ /page2
    └─ /page3
        ├─ /page3a
        ├─ /page3b
        └─ /external-link (rejected - not allowed domain)

The allowedDomains whitelist ensures we stay within our target domains
and don't follow links to unrelated sites."
```

### Question 9: "How do you handle duplicate content?"

**Answer:**

```
"We prevent duplicate content at multiple levels:

Level 1 - URL Normalization:
  Different URLs with same content normalize to same URL
  Example: ?utm_source=x vs ?utm_source=y → both normalize to base URL

Level 2 - Visited Set:
  Within a single crawl session, track visited URLs
  Prevents cycles and re-crawling in same run

Level 3 - Database Check:
  Before saving, check if URL exists in MongoDB
  If content hash is identical, mark as 'unchanged'
  Update only metadata, don't re-process

Level 4 - Link Extraction:
  Extract all links once per crawl session
  For index/search: don't re-index unchanged content
  Save bandwidth by not re-downloading if content same

This means:
- First crawl of URL: insert new document
- Second crawl with same content: mark unchanged, skip processing
- Second crawl with different content: update document

The contentHash ensures we're not fooled by minor formatting changes
"
```

### Question 10: "What are the key files and their relationships?"

**Answer with diagram:**

```
crawlAllDomains.js [ENTRY POINT]
    │
    └─→ crawlDomain.js [ORCHESTRATOR]
         ├─→ normalizeUrl.js [STANDARDIZE]
         │
         ├─→ isAllowedDomain.js [FILTER by domain]
         │
         ├─→ robotsCheck.js [RESPECT RULES]
         │
         ├─→ ratelimiter.js [POLITENESS]
         │
         ├─→ retryRequest.js [RESILIENCE]
         │   └─→ fetchPage.js [GET HTML]
         │
         ├─→ contentHasher.js [DETECT DUPLICATES]
         │
         ├─→ crawlRepository.js [SAVE TO DB]
         │
         └─→ linkExtractor.js [FIND MORE PAGES]

Key relationships:
- crawlDomain is the heart - it orchestrates everything
- Each file has a single responsibility
- Files are called in sequence for each URL
- Results flow up and feed into next stages
- Statistics accumulate and bubble up to crawlAllDomains
```

---

## 🎯 Interview Practice Scenarios

### Scenario 1: "A critical site is being crawled slowly"

**What to investigate:**

1. Check rate limiter: Is requestsPerSecond too low?
2. Check retryRequest: Are retries taking too long?
3. Check robots.txt: Is Crawl-delay directive too strict?
4. Check network: Are fetches timing out?

**Solution:**

```javascript
// Increase request rate
{
  requestsPerSecond: 5,  // was 2, now 5
  maxRetries: 2,          // was 3, reduce retry attempts
  retryDelay: 500         // was 1000, wait less between retries
}
```

### Scenario 2: "We're getting our bot IP banned"

**Causes:**

1. Rate limiter too aggressive (making too many requests)
2. Not respecting robots.txt
3. Not respecting Crawl-delay directive
4. Fetching too many pages too quickly

**Solution:**

```javascript
// Be more respectful
{
  requestsPerSecond: 1,    // Slow down (1 req/sec)
  maxPages: 100,            // Limit crawl scope
  // Ensure robots.txt is respected (already doing this)
}
```

### Scenario 3: "Database has duplicate pages"

**Causes:**

1. URL normalization bug
2. Race condition in crawlRepository
3. Multiple crawl sessions running simultaneously

**Solution:**

1. Review normalizeUrl for edge cases
2. Add database index on `url` field with unique constraint
3. Use database transactions for saveRawPage

---

## 📊 Performance & Optimization

### Metrics to Track

```javascript
// Per crawl session
- Crawl time: How long did it take?
- Pages per second: Speed metric
- Hit rate: How many pages had changed (updated/created vs unchanged)
- Failure rate: Failed / total crawled

// Database
- Query time for "find by URL"
- Update time for saveRawPage
- Index effectiveness
```

### Optimization Ideas

1. **Parallel crawling**: Instead of BFS single-threaded, use worker threads
2. **Smarter caching**: Cache robots.txt longer, only re-fetch on Crawl-delay change
3. **Incremental crawls**: Track last-modified, only crawl pages likely to have changed
4. **Batch operations**: Insert many pages at once instead of one-by-one

---

## 🔐 Common Pitfalls & How We Avoid Them

| Pitfall                   | Problem                             | Our Solution                            |
| ------------------------- | ----------------------------------- | --------------------------------------- |
| **Infinite loops**        | Following circular links            | visited Set, maxPages limit             |
| **Crawler bomb**          | Making too many requests            | Rate limiting, robots.txt respect       |
| **Duplicate content**     | Crawling same page multiple times   | URL normalization, content hashing      |
| **Stale content**         | Not updating changed pages          | Re-crawl cycle, content hash comparison |
| **Broken crawls**         | Temporary network failure stops all | Retry logic with backoff                |
| **Resource leak**         | Out of memory from huge pages       | Timeout (10s), streaming parsing        |
| **Blocked by robots.txt** | Respecting but being too strict     | Proper robots.txt parsing, caching      |

---

## 🚀 What to Say in an Interview

### Opening Statement

```
"The DevIndex crawler is a sophisticated web scraping system designed to
ethically and efficiently discover, fetch, and index content from multiple
documentation sources. It's built on BFS discovery, respects robots.txt and
rate limits, detects content changes through hashing, and stores everything
in MongoDB for later indexing and searching.

The architecture follows a pipeline pattern where each URL goes through
normalization, permission checks, fetching, hashing, storage, and link
extraction stages."
```

### Closing Statement

```
"Each component has a specific responsibility, making the system modular
and maintainable. The error handling via retries and the statistical tracking
make it production-ready. The content hashing ensures we're not wasting
resources re-processing unchanged pages, and the rate limiting ensures we're
respectful of the sites we're crawling."
```

---

## 📚 Reference Checklist for Interview

- [x] Know what each file does
- [x] Know the order of operations
- [x] Know why each step exists
- [x] Know how robots.txt works
- [x] Know why URL normalization matters
- [x] Know why content hashing matters
- [x] Know retry logic strategy
- [x] Know rate limiting purpose
- [x] Know how pages are discovered (BFS)
- [x] Know what gets saved to database
- [x] Be ready to explain trade-offs
- [x] Be ready to suggest optimizations

---

**Good luck with your interview! This journey should help you explain the crawler with confidence and depth.**
