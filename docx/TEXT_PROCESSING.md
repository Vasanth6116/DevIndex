# Text Processing Pipeline
## Developer Knowledge Search Engine

**Status:** Draft v1.0
**Last Updated:** 2026-07-20
**Companion Documents:** `CRAWLER.md`, `INDEXING.md`, `RANKING.md`

---

## 1. Why This Stage Exists

Raw crawled HTML is not searchable. Before anything can go into an inverted index, it must be transformed into a normalized, consistent set of terms — the same normalization must be applied to **both indexed documents and incoming user queries**, or matching breaks entirely (a query for "running" would never match a document indexed as "run" if only one side is stemmed).

This is also one of the highest-risk stages for falling into the "wrapper trap": it's tempting to call a library function for every step without understanding what it's actually doing to the text, or why. This document explains the *why* behind every stage, not just the *how*.

---

## 2. Pipeline Overview

```
Raw HTML (from raw_pages collection)
        │
        ▼
┌───────────────────┐
│ 1. HTML Cleaning     │  Strip nav/ads/footer, extract main content (see CRAWLER.md §2.7)
└─────────┬─────────┘
        ▼
┌───────────────────┐
│ 2. Normalization      │  Lowercase, unicode normalization, punctuation handling
└─────────┬─────────┘
        ▼
┌───────────────────┐
│ 3. Tokenization        │  Split text into individual terms/tokens
└─────────┬─────────┘
        ▼
┌───────────────────┐
│ 4. Stop Word Removal    │  Remove high-frequency, low-information words
└─────────┬─────────┘
        ▼
┌───────────────────┐
│ 5. Stemming              │  Reduce words to root form
└─────────┬─────────┘
        ▼
   Clean Token Stream ──▶ passed to Indexer (INDEXING.md)
```

**Critical design rule:** the exact same pipeline (stages 2–5) must run on both documents at index time and on queries at search time. This is implemented as a single shared module (`textPipeline.js`) imported by both the indexer and the search API — never duplicated logic in two places.

---

## 3. Stage-by-Stage Detail

### 3.1 HTML Cleaning

Already covered in `CRAWLER.md` §2.7 (content extraction). By the time text reaches this pipeline, it should already be plain text (article/doc body only, HTML tags stripped). This document assumes that input.

### 3.2 Normalization

**Purpose:** Ensure textual variations that mean the same thing are treated identically before tokenization.

**Operations:**
- Lowercase all text (`"React"` and `"react"` should match).
- Unicode normalization (NFC form) to handle accented characters consistently.
- Strip or standardize punctuation that isn't semantically meaningful (but be careful — see the special-case handling below).

**Special case — technical content has punctuation that matters:**
Developer documentation is full of tokens where naive punctuation stripping destroys meaning: `Node.js`, `C++`, `useState()`, `.env`, `@angular/core`. A generic NLP pipeline built for prose (news articles, novels) will mangle these. This is a real engineering decision point, not a footnote.

**Approach:** Maintain a small set of **protected token patterns** (regex-based) checked before generic punctuation stripping — e.g., preserve `.` inside recognized patterns like `\w+\.\w+` (catches `Node.js`, `lodash.js`), preserve `++`/`--`/`#` in known language names (`C++`, `C#`), preserve `@`-prefixed package scope names. This is documented explicitly as a domain-specific adaptation of standard IR preprocessing — a good interview talking point (generic NLP pipelines aren't domain-agnostic; developer content needs deliberate adaptation).

### 3.3 Tokenization

**Purpose:** Split normalized text into discrete terms (tokens) that become the units of the inverted index.

**Naive approach:** split on whitespace — insufficient, since it doesn't handle punctuation-adjacent tokens (`"array,"` should tokenize as `"array"` not `"array,"`) or the technical-token special cases above.

**Chosen approach:** Use `natural`'s `WordTokenizer` as the baseline, layered with a pre-tokenization pass that protects technical patterns (Section 3.2) by temporarily replacing them with placeholder tokens, tokenizing normally, then restoring them.

```js
// Simplified concept — see actual implementation in services/text-processor
const PROTECTED_PATTERNS = [/\b\w+\.\w+\b/g, /\bC\+\+\b/g, /\bC#\b/g];
// 1. Extract and placeholder-protect matches
// 2. Run standard tokenizer on the rest
// 3. Restore protected tokens post-tokenization
```

### 3.4 Stop Word Removal

**Purpose:** Remove extremely high-frequency, low-discriminative words ("the", "is", "a", "and") that appear in nearly every document and contribute negligible ranking signal, while bloating the index.

**Trade-off to understand deeply:** Stop word removal is a **space/performance optimization**, not a correctness requirement — modern ranking functions like BM25 already down-weight common terms naturally via the IDF component. Removing stop words is still worth doing at this project's scale for index size and query speed, but it should be understood as an engineering optimization, not "these words don't matter."

**Domain-specific caveat:** Some default English stop-word lists include words that matter in a technical context. For example, "not" is often in stop-word lists but could matter in a phrase like "not equal" in some contexts — though for a keyword/BM25 based system (not exact phrase-sensitive booleans), this is a minor concern. More concretely: single-letter tokens like `"c"` (as in the C language) or `"r"` (as in the R language) are sometimes stripped by generic tokenizers as noise — worth explicitly whitelisting in this domain.

**Approach:** Use a standard English stop-word list (from `natural` or a maintained list like the one from NLTK) as the base, with a small **domain-specific exception whitelist** (e.g., preserve single-character language names like `c`, `r`, `go` is already 2 chars so less of an issue).

### 3.5 Stemming

**Purpose:** Reduce inflected/derived word forms to a common root so that "running", "runs", and "ran" all map to the same index term, increasing recall (a query for "run" should match a document that only contains "running").

#### Porter Stemmer vs. Snowball Stemmer

| Aspect | Porter Stemmer | Snowball Stemmer |
|---|---|---|
| Origin | Martin Porter, 1980 | Also by Martin Porter, later, more refined ("Porter2") |
| Language Support | English only | English + many other languages (French, German, Spanish, etc.) |
| Aggressiveness | Slightly less consistent on edge cases | More consistent rule application, generally considered an improvement over original Porter |
| Performance | Fast | Fast, comparable |
| Availability in `natural` (npm) | Yes (`PorterStemmer`) | Yes (`PorterStemmer` in `natural` is actually closer to Porter2/Snowball in some implementations — verify against the specific npm package version docs) |
| Recommendation for this project | ✅ Use this | Reserve as an upgrade path if multi-language support is ever added (non-goal currently) |

**Why Porter Stemmer for this project:** English-only content (per `PRD.md` non-goals — multi-language support explicitly out of scope), so Snowball's multi-language advantage isn't relevant here. Porter is simpler, extremely well-documented, and the de facto standard taught in IR courses (including Information Storage & Retrieval coursework) — meaning you can explain its rule-based suffix-stripping logic in an interview in real depth.

**How Porter Stemmer actually works (know this, don't just call the function):**
It applies a sequence of rule-based suffix-stripping steps, conditioned on the syllable structure of the remaining stem (measured via a "measure" of consonant-vowel sequences). For example:
- `SSES → SS` (e.g., "caresses" → "caress")
- `IES → I` (e.g., "ponies" → "poni")
- `ATIONAL → ATE` (e.g., "relational" → "relate")

These rules are applied in a specific order across multiple passes, with conditions preventing over-stemming short words.

**Known limitation — over-stemming and under-stemming:**
- *Over-stemming*: unrelated words collapse to the same stem (e.g., "university" and "universe" can both stem toward "univers" in some stemmer implementations) — hurts precision.
- *Under-stemming*: related words fail to collapse to the same stem (e.g., irregular forms) — hurts recall.

This is a **real, documented trade-off**, not a flaw unique to your implementation — it's inherent to rule-based stemming, and is exactly why lemmatization (below) exists as a more linguistically accurate alternative.

#### Stemming vs. Lemmatization

| Aspect | Stemming | Lemmatization |
|---|---|---|
| Method | Rule-based suffix stripping | Dictionary/morphological-analysis based, produces real dictionary words |
| Speed | Very fast | Slower (requires vocabulary/POS lookup) |
| Accuracy | Lower (can produce non-words, e.g., "argu" from "argue") | Higher (produces valid words, e.g., "be" from "was") |
| Library needs | `natural`'s built-in Porter Stemmer | Requires POS tagging + a lexical database (e.g., WordNet) — much heavier |
| Recommendation | ✅ Use for this project | Document as a Phase 2+ upgrade option, not required for MVP |

**Why stemming over lemmatization for this project:** Lemmatization requires part-of-speech tagging and a dictionary lookup (e.g., WordNet), which is meaningfully heavier NLP tooling than justified at Phase 1 scale, and the accuracy gain matters more for nuanced natural-language text than for developer documentation, which uses fairly consistent technical vocabulary. This is documented as a conscious trade-off, with lemmatization noted as a legitimate future improvement.

### 3.6 Query-Time Spell Correction (Phase 2)

**Purpose:** Handle user typos ("reudx" → "redux") gracefully instead of returning zero results.

**Approach (Phase 2):** Edit-distance based correction (Levenshtein distance) against the vocabulary already present in the inverted index — if a query term isn't found in the index vocabulary, find the closest known term within a small edit-distance threshold (e.g., ≤2) and suggest/auto-correct.

**Library option:** `natural`'s `LevenshteinDistance`, or a dedicated package like `fast-levenshtein`. A from-scratch implementation of edit distance is also a legitimate, valuable exercise (classic dynamic programming problem, directly relevant to DSA interview prep) — recommended to implement this one manually even though libraries exist, given its educational value and simplicity.

---

## 4. Worked Example (End-to-End)

**Input (cleaned HTML text):**
> "React's useEffect() Hook lets you synchronize a component with an external system. The cleanup function runs before the component is removed from the UI."

**After normalization:**
> "react's useeffect() hook lets you synchronize a component with an external system. the cleanup function runs before the component is removed from the ui."

**After tokenization (with technical-token protection for `useEffect()`):**
> `[react's, useeffect(), hook, lets, you, synchronize, a, component, with, an, external, system, the, cleanup, function, runs, before, the, component, is, removed, from, the, ui]`

**After stop word removal:**
> `[react's, useeffect(), hook, lets, synchronize, component, external, system, cleanup, function, runs, removed, ui]`

**After stemming:**
> `[react, useeffect(), hook, let, synchron, compon, extern, system, cleanup, function, run, remov, ui]`

This final token list is what gets fed into the inverted index (`INDEXING.md`) as postings for this document.

---

## Recommended Libraries

| Library | Purpose | Why |
|---|---|---|
| `natural` | Tokenization, Porter Stemmer, stop word lists | Native Node.js, no external service, sufficient for English-only project scope |
| `fast-levenshtein` (optional) | Edit-distance for spell correction | Lightweight, or implement manually for DSA practice |
| Custom regex module | Protect technical tokens (`Node.js`, `C++`) before generic tokenization | No existing library handles developer-specific token patterns — this is genuinely custom logic worth writing and explaining |

## Recommended Tools

| Tool | Purpose |
|---|---|
| Node REPL / small test scripts | Manually verify pipeline output on sample documentation snippets before wiring into the full indexer |
| Jest | Unit tests per pipeline stage (critical — see Testing section below) |

## Recommended Folder Structure

```
services/text-processor/
├── src/
│   ├── normalize.js
│   ├── tokenize.js
│   ├── stopwords.js
│   ├── stopwords-whitelist.js     # domain-specific exceptions (c, r, etc.)
│   ├── stem.js
│   ├── protectedPatterns.js       # Node.js, C++, C#, @scope/pkg patterns
│   └── pipeline.js                # composes all stages; imported by BOTH indexer and search API
└── tests/
    └── pipeline.test.js
```

## Best Practices

- Implement the pipeline as **one shared module** used identically by both the indexing path and the query path — never let these drift into two implementations.
- Write unit tests per stage with real developer-documentation snippets (not generic English prose) as test fixtures, since that's the actual content this pipeline processes.
- Document every deviation from "textbook" IR preprocessing (e.g., technical-token protection) as a deliberate, explained decision.

## Common Mistakes

- Using a generic English stop-word list without checking it against real technical content (accidentally treating language names like "r" or "go" as noise words).
- Applying stemming/tokenization differently at index time vs. query time — the single most common bug in from-scratch search engines, causing queries to silently return zero results.
- Blindly stripping all punctuation, destroying meaningful tokens like `Node.js`, `.env`, `C++`.
- Treating stemming as "obviously correct" without understanding or being able to explain its over-stemming/under-stemming trade-offs.

## Learning Resources

- *Introduction to Information Retrieval* (Manning, Raghavan, Schütze), Chapter 2 (Term Vocabulary) — canonical coverage of tokenization, stop words, stemming/lemmatization trade-offs.
- Original Porter Stemmer paper: M.F. Porter, "An algorithm for suffix stripping" (1980) — short, readable, and a genuinely strong thing to reference in an interview.
- `natural` npm package documentation — for the exact API surface used in this project.

## Future Improvements

- Upgrade from stemming to full lemmatization using a POS-tagging + WordNet-based approach, once justified by observed precision issues.
- Expand the technical-token protection pattern list as more source domains are added and new edge cases are discovered.
- Add synonym expansion (e.g., "JS" ↔ "JavaScript", "k8s" ↔ "Kubernetes") — valuable and directly relevant to this project's technical vocabulary, documented as a Phase 2+ enhancement.

## Interview Questions

1. "Walk me through what happens to a raw sentence of documentation text before it becomes searchable."
2. "Why did you choose stemming over lemmatization, and what do you lose by that choice?"
3. "How do you make sure your tokenization doesn't break tokens like `Node.js` or `C++`?"
4. "What's the actual difference between Porter and Snowball stemmers, and why does it matter here?"
5. "Why must the query and the document go through the exact same processing pipeline?"
6. "Give me an example of over-stemming and explain why it happens."
