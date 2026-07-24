# Crawler Design & Implementation
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `PRD.md`, `SYSTEM_ARCHITECTURE.md`, `TECH_STACK.md`

---

## 1. What a Web Crawler Actually Does

A crawler's job is deceptively simple to state and genuinely hard to do well: **starting from a set of seed URLs, systematically fetch pages, extract new links, and repeat — while being efficient, polite, and resilient to failure.**

For this project, the crawler is deliberately **not** a general-purpose web crawler. It operates over a **fixed whitelist of trusted domains** (official docs, engineering blogs, educational sites), which removes several hard problems general crawlers must solve (spam detection, infinite crawl spaces, adversarial content) and lets us focus crawler design effort on the parts that are genuinely IR/systems-design relevant: queuing, politeness, deduplication, and failure recovery.

---

## 2. Core Concepts

### 2.1 Robots.txt

`robots.txt` is a file hosted at the root of a domain (e.g., `https://developer.mozilla.org/robots.txt`) that declares which paths a well-behaved crawler may or may not access, and sometimes specifies a crawl-delay.

**Why it matters here:** Respecting `robots.txt` isn't optional politeness — it's the difference between "a legitimate technical project" and "something that looks like scraping abuse" if you ever need to explain this project publicly (e.g., on a resume, in an interview, or if a site operator notices unusual traffic).

**Implementation approach:** Fetch and parse `robots.txt` once per domain, cache the parsed rules (disallowed paths, crawl-delay) in memory (or Redis) for the duration of a crawl session, and check every candidate URL against the cached ruleset before enqueueing it.

### 2.2 Sitemaps

Many documentation sites expose a `sitemap.xml` listing all indexable URLs directly — this is often a **more efficient discovery mechanism than following links recursively**, since it avoids crawling navigation/index pages just to find the URLs you actually want.

**Approach:** For each whitelisted domain, first attempt to fetch and parse `sitemap.xml`. If present, seed the URL queue directly from it. Fall back to link-following crawling only for domains without a sitemap.

### 2.3 URL Frontier (Queue)

The "frontier" is the set of URLs discovered but not yet crawled. Two classic traversal strategies:

| Strategy | Description | Trade-off |
|---|---|---|
| **Breadth-First (BFS)** | Crawl all URLs at depth N before moving to depth N+1 | Tends to surface high-level/index pages first; more predictable, easier to rate-limit evenly across domains |
| **Depth-First (DFS)** | Follow a single path as deep as possible before backtracking | Can get "stuck" deep in one section of a site; less even domain coverage |

**Chosen approach:** BFS, implemented via a FIFO queue (BullMQ job queue backed by Redis). BFS is the standard choice for crawlers because it naturally produces even, controllable coverage across a domain — which matters when you're trying to respect per-domain rate limits fairly.

### 2.4 Duplicate Detection

Without deduplication, a crawler can waste enormous effort re-fetching the same content reached via different URLs (e.g., `?utm_source=...` query params, trailing slashes, `http` vs `https`).

**Approach:**
1. **URL normalization** before dedup check: lowercase the host, strip tracking query params, remove trailing slashes, resolve relative URLs to absolute.
2. **Hash-based dedup:** store a hash (or the normalized URL itself, indexed) of every URL ever enqueued, in MongoDB or a Redis Set, and check membership before enqueueing a new candidate.
3. **Content-level dedup (secondary):** hash the extracted text content itself (after cleaning) to catch cases where two different URLs serve identical content (common with printable/AMP page variants).

### 2.5 Incremental Crawling & Recrawling

Documentation doesn't change every minute, so full recrawls on every run are wasteful.

**Approach:**
- Store `lastCrawledAt` and (where available) `Last-Modified` / `ETag` HTTP headers per page.
- On recrawl, send a conditional request (`If-Modified-Since` or `If-None-Match`); a `304 Not Modified` response means no reprocessing needed.
- Phase 1: manual/on-demand crawl trigger. Phase 2: scheduled recrawl (e.g., a daily cron-like job via `node-cron` or a scheduled BullMQ repeatable job) with per-domain configurable frequency (official docs might recrawl weekly; fast-moving engineering blogs might recrawl daily).

### 2.6 Storage of Raw Content

Raw HTML is stored as-fetched (before cleaning) in a `raw_pages` MongoDB collection, alongside crawl metadata. This separation (raw storage vs. processed `documents` collection) is deliberate — see `DATABASE.md` — so that if the text-processing logic changes later (e.g., improved HTML cleaning heuristics), you can **reprocess without re-crawling**.

### 2.7 Parsing & HTML Extraction

Extracting the "real" article/documentation content from a page — as opposed to navigation bars, footers, ads, and related-links widgets — is one of the trickier practical problems in crawling.

**Approach (Phase 1, heuristic-based):**
- Use Cheerio to parse the DOM.
- Prefer content inside semantic tags: `<article>`, `<main>`, elements with common content-container classes/IDs (`.content`, `#main-content`, `.markdown-body` — common on doc sites using static site generators).
- Strip known noise selectors: `nav`, `footer`, `.sidebar`, `.advertisement`, `script`, `style`.
- Fall back to largest-text-block heuristic (the DOM node with the highest ratio of text-to-tag-count) if no semantic container is found.

This heuristic approach won't be perfect — document known failure cases per domain in a config file rather than trying to build a universal solution; this is honest engineering, not a shortcut.

---

## 3. Ethical Crawling Practices

| Practice | Implementation |
|---|---|
| Identify yourself | Set a descriptive `User-Agent` header, e.g., `DevKnowledgeSearchBot/1.0 (+https://github.com/yourname/project; contact@email.com)` |
| Respect `robots.txt` | Always check before crawling — no exceptions, even for "just testing" |
| Rate-limit per domain | Never exceed ~1 request/second per host by default; respect `Crawl-delay` in `robots.txt` if present and stricter |
| Avoid crawling behind auth | Never attempt to crawl logged-in-only content |
| Don't redistribute full content | Store text for indexing/snippet-generation only; search results link back to the original source, they don't reproduce full articles |
| Handle `429`/`503` gracefully | Back off significantly (see retry strategy below) rather than retrying aggressively |

---

## 4. Rate Limiting & Retry Strategy

### 4.1 Rate Limiting

**Approach:** Per-domain token bucket or simple fixed-delay throttling, implemented via BullMQ's built-in rate limiter (`limiter` option on a queue, scoped per domain-specific queue or job grouping).

```
Domain: developer.mozilla.org → max 1 request / 1000ms
Domain: react.dev             → max 1 request / 1000ms
```

### 4.2 Retry with Exponential Backoff

| Attempt | Delay Before Retry |
|---|---|
| 1st failure | 1s |
| 2nd failure | 4s |
| 3rd failure | 16s |
| 4th failure | Give up, log as permanent failure |

**Implementation:** BullMQ's built-in `attempts` + `backoff: { type: 'exponential', delay: 1000 }` job options handle this directly — no custom retry loop needed.

**Failure isolation:** Each URL is its own job. A failed job never blocks or crashes the queue/worker processing other jobs — this is a core reliability requirement (see `PRD.md` NFR on reliability).

---

## 5. Crawler Sequence (Detailed)

```
1. Load whitelist config (domains + seed URLs + crawl rules)
2. For each domain:
     a. Fetch and cache robots.txt
     b. Attempt sitemap.xml discovery
     c. Seed URL queue (from sitemap, or seed URLs if none)
3. Worker picks up job (URL) from queue:
     a. Check robots.txt rules for this URL — skip if disallowed
     b. Check dedup store — skip if already crawled/queued
     c. Apply rate limit delay for this domain
     d. Fetch page (Axios; Playwright fallback if configured for this domain)
     e. On success:
          - Store raw HTML + metadata in MongoDB (raw_pages)
          - Extract outbound links, normalize, enqueue new unseen URLs
          - Enqueue page for text-processing pipeline
     f. On failure:
          - Log failure with reason (timeout, 404, 500, etc.)
          - Retry per backoff policy, or mark permanently failed after max attempts
4. Repeat until queue empty (initial crawl) or on recurring schedule (recrawl)
```

---

## 6. Recommended Tools

| Tool Name | Purpose | Why Recommended | Advantages | Disadvantages | Alternatives | Industry Adoption | Ease of Learning | Docs Quality | Student-Suitable | Production-Scalable |
|---|---|---|---|---|---|---|---|---|---|---|
| **Axios** | HTTP client | Simple, retry-friendly via interceptors | Promise-based, widely known | No built-in retry (must add) | `node-fetch`, native `fetch` | Very high | Easy | Excellent | Yes | Yes |
| **Cheerio** | HTML parsing | Fast, no browser overhead, jQuery-like API | Lightweight, fast | No JS execution | Playwright, JSDOM | High | Easy | Excellent | Yes | Yes (with fallback for JS-rendered pages) |
| **Playwright** | Headless browser (fallback) | Handles JS-rendered pages | Full browser fidelity | Slow, resource-heavy | Puppeteer | High (growing) | Medium | Excellent | Yes, sparingly | Yes, at higher cost |
| **robots-parser** (npm) | Parse robots.txt | Small, focused, does one job well | Simple API | Minimal | Custom parser (not recommended — reinventing a solved problem) | Medium | Easy | Good | Yes | Yes |
| **BullMQ** | Job queue, retries, rate limiting | Mature, Redis-backed, built-in backoff/rate-limit support | Handles most of the hard queueing logic for you | Requires Redis | Bee-Queue, Agenda | High | Medium | Excellent | Yes | Yes |
| **Winston** | Structured logging | Per-domain crawl success/failure logs | Flexible transports (console, file, future ELK) | None significant | Pino (faster, less flexible formatting) | Very high | Easy | Excellent | Yes | Yes |

**Installation (core crawler stack):**
```bash
npm install axios cheerio robots-parser bullmq ioredis winston
```

---

## 7. Recommended Libraries

- `axios` — HTTP requests
- `cheerio` — HTML parsing/extraction
- `robots-parser` — robots.txt compliance
- `bullmq` + `ioredis` — job queue, retries, rate limiting
- `winston` — structured logging
- `xml2js` or `fast-xml-parser` — sitemap.xml parsing
- `playwright` — fallback for JS-rendered domains only

## Recommended Tools

| Tool | Purpose |
|---|---|
| Redis (Docker) | BullMQ backing store |
| MongoDB Compass | Inspect `raw_pages` collection during development |
| Postman | Manually test crawl-trigger admin endpoints |

## Recommended Folder Structure

```
services/crawler/
├── config/
│   └── whitelist.json         # Domains, seed URLs, crawl-delay overrides
├── src/
│   ├── queue/
│   │   ├── crawlQueue.js       # BullMQ queue setup
│   │   └── worker.js            # Job processor
│   ├── robots/
│   │   └── robotsCache.js       # Fetch + cache robots.txt per domain
│   ├── sitemap/
│   │   └── sitemapParser.js
│   ├── fetch/
│   │   ├── httpFetcher.js        # Axios-based fetch
│   │   └── browserFetcher.js      # Playwright fallback
│   ├── dedup/
│   │   └── urlNormalizer.js
│   ├── extract/
│   │   └── contentExtractor.js    # Cheerio-based extraction
│   └── storage/
│       └── rawPageRepository.js
├── logs/
└── index.js
```

## Best Practices

- Always check `robots.txt` before crawling — build this as the very first module, before anything else.
- Normalize URLs before every dedup check and every queue insertion — inconsistent normalization is the most common source of duplicate crawling bugs.
- Log every failure with enough context (URL, status code, attempt number) to debug without re-running the crawl.
- Keep the whitelist config data-driven (a JSON/YAML file), not hardcoded — makes adding new trusted sources trivial and demonstrates config-driven design thinking.

## Common Mistakes

- Forgetting to normalize URLs, leading to the same page being crawled dozens of times with different query strings.
- Crawling too aggressively and getting rate-limited or IP-blocked by a target site — always start conservative (1 req/sec) and only relax if the site's `robots.txt` explicitly allows more.
- Treating a single page failure as fatal to the whole crawl job instead of isolating it.
- Using Playwright for every page "just to be safe" — this makes the crawler 10-50x slower than necessary for the ~90% of sites that don't need JS rendering.
- Not caching `robots.txt` per domain, causing a redundant fetch before every single page.

## Learning Resources

- Google's "Introduction to Robots.txt" documentation (developers.google.com) — canonical reference.
- BullMQ official documentation — directly covers job retries, backoff, and rate limiting patterns used here.
- "Web Scraping with Node.js" — general Cheerio/Axios patterns (many good free tutorials exist; cross-reference multiple, don't rely on just one).

## Future Improvements

- Distributed crawling across multiple worker processes/machines once single-node throughput becomes a proven bottleneck (document the sharding-by-domain-hash strategy even if unimplemented).
- Smarter content-extraction using a trained classifier instead of hand-tuned heuristics (this itself is a small, interesting ML side-project).
- Automatic new-source discovery/suggestion (out of scope per `PRD.md` non-goals, but worth noting as a natural extension).

## Interview Questions

1. "How does your crawler decide what NOT to crawl?"
2. "Walk me through what happens when a crawl job fails — where does it go, and how do you know it failed?"
3. "Why BFS instead of DFS for your URL frontier?"
4. "How do you avoid crawling the same content twice, given that sites often serve the same page under many URLs?"
5. "When would you reach for Playwright instead of Cheerio, and why not just always use Playwright to be safe?"
6. "How would this crawler need to change to run across multiple machines instead of one?"
