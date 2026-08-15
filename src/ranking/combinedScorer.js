/**
 * Combined Ranking Scorer
 *
 * Orchestrates multiple ranking signals:
 * 1. Base ranking (BM25 or TF-IDF)
 * 2. Source authority weighting
 * 3. Freshness signal
 *
 * This module composes the signals into a final score, allowing each
 * component to be toggled independently for experimentation and evaluation.
 *
 * IMPORTANT: All signals should be tuned against manual evaluation (see evaluation.js)
 * to verify they actually improve ranking quality.
 */

import { scoreDocumentsBM25 } from "./bm25.js";
import {
  applyAuthorityWeighting,
  getAuthorityWeight,
} from "./sourceAuthority.js";
import { applyFreshnessBoost, computeFreshnessBoost } from "./freshness.js";

/**
 * Configuration for combined scorer
 * Each flag enables/disables a signal for A/B testing
 */
export const COMBINED_SCORER_CONFIG = {
  useBaseRanking: true, // Use BM25 (true) or TF-IDF (false)
  baseRankingK1: 1.5, // BM25 k1 parameter
  baseRankingB: 0.75, // BM25 b parameter

  useAuthorityWeighting: true, // Apply source authority weights
  authorityWeight: 1.0, // Multiplier for authority signal (0.0-3.0)

  useFreshnessBoost: true, // Apply freshness decay
  freshnessWeight: 1.0, // Multiplier for freshness signal (0.0-2.0)
};

/**
 * Score documents using all enabled signals
 *
 * This is the primary scoring function for Phase 2+
 *
 * @param {Object} params - Parameters object
 * @param {string[]} params.queryTerms - Processed query terms
 * @param {Object} params.index - Inverted index
 * @param {Object} params.docLengths - Document lengths
 * @param {number} params.avgDocLength - Average document length
 * @param {number} params.totalDocuments - Total documents in corpus
 * @param {Array<Object>} params.documents - Full document metadata (with sourceType, timestamps)
 * @param {Object} [params.config] - Override default COMBINED_SCORER_CONFIG
 * @returns {Array<{docId, score, title, url, sourceType, signals}>} Ranked documents with signal breakdown
 */
export function scoreDocumentsCombined({
  queryTerms,
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
  config = COMBINED_SCORER_CONFIG,
}) {
  // Step 1: Base ranking (BM25)
  const baseRanked = scoreDocumentsBM25({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
    k1: config.baseRankingK1,
    b: config.baseRankingB,
  });

  // Enrich with document metadata
  const docsWithMetadata = baseRanked.map(({ docId, score }) => {
    const doc = documents.find((d) => d.id === docId);
    return {
      docId,
      baseScore: score,
      score: score,
      title: doc?.title || "Unknown",
      url: doc?.url || "",
      sourceType: doc?.sourceType || "unknown",
      crawledAt: doc?.crawledAt,
      publishedAt: doc?.publishedAt,
      signals: {
        base: score,
        authority: 1.0,
        freshness: 1.0,
      },
    };
  });

  // Step 2: Apply authority weighting
  let scored = docsWithMetadata;
  if (config.useAuthorityWeighting) {
    scored = scored.map((doc) => {
      const authorityWeight = getAuthorityWeight(doc.sourceType);
      const authoritySignal =
        1 + (authorityWeight - 1) * config.authorityWeight;
      return {
        ...doc,
        score: doc.score * authoritySignal,
        signals: {
          ...doc.signals,
          authority: authoritySignal,
        },
      };
    });
  }

  // Step 3: Apply freshness boost
  if (config.useFreshnessBoost) {
    scored = scored.map((doc) => {
      const freshnessFactor = computeFreshnessBoost({
        crawledAt: doc.crawledAt,
        publishedAt: doc.publishedAt,
      });
      // Interpolate freshness signal strength
      const freshnessSignal =
        1 + (freshnessFactor - 1) * config.freshnessWeight;
      return {
        ...doc,
        score: doc.score * freshnessSignal,
        signals: {
          ...doc.signals,
          freshness: freshnessSignal,
        },
      };
    });
  }

  // Step 4: Final re-ranking by combined score
  scored.sort((a, b) => b.score - a.score);

  return scored;
}

/**
 * Score using only base ranking (useful for baseline A/B testing)
 */
export function scoreDocumentsBaselineOnly({
  queryTerms,
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
}) {
  return scoreDocumentsCombined({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
    documents,
    config: {
      useBaseRanking: true,
      useAuthorityWeighting: false,
      useFreshnessBoost: false,
    },
  });
}

/**
 * Score using base + authority only (freshness disabled)
 */
export function scoreDocumentsWithAuthority({
  queryTerms,
  index,
  docLengths,
  avgDocLength,
  totalDocuments,
  documents,
}) {
  return scoreDocumentsCombined({
    queryTerms,
    index,
    docLengths,
    avgDocLength,
    totalDocuments,
    documents,
    config: {
      useBaseRanking: true,
      useAuthorityWeighting: true,
      useFreshnessBoost: false,
    },
  });
}

/**
 * Export the main combined scorer as default
 */
export default scoreDocumentsCombined;
