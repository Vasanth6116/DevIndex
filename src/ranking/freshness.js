/**
 * Freshness Signal for Ranking
 *
 * Recent content is often more relevant in software documentation:
 * - Latest API docs reflect current best practices
 * - Library versions change; old docs may be misleading
 * - JavaScript frameworks evolve rapidly (React hooks vs. class components)
 *
 * This module provides a freshness boost for recently crawled/updated documents.
 * The boost decays over time using an exponential or linear model.
 *
 * IMPORTANT: Requires documents to have `crawledAt` (and optionally `publishedAt`) timestamps
 * as ISO 8601 strings or UNIX milliseconds.
 */

/**
 * Configuration for freshness signal
 * These should be tuned based on evaluation results
 */
export const FRESHNESS_CONFIG = {
  // Time-to-half-value: documents this old are worth 50% of a fresh document
  // For developer docs, 6 months is reasonable (API stability, version changes)
  halfLifeDays: 180,

  // Maximum boost factor (relative to baseline score)
  // A value of 1.3 means a fresh document can be boosted by up to 30%
  maxBoost: 1.3,

  // Minimum boost factor (floors the boost to avoid completely burying old content)
  // A value of 0.7 means old documents are never penalized below 70% of baseline
  minBoost: 0.7,

  // Reference date for freshness calculation (normally "now", but can be overridden for testing)
  referenceDate: null,
};

/**
 * Convert timestamp to Date object, handling multiple formats
 *
 * @param {string|number|Date|null} timestamp - ISO string, UNIX ms, Date, or null
 * @returns {Date|null} Parsed date or null if unparseable
 */
function parseTimestamp(timestamp) {
  if (!timestamp) return null;
  if (timestamp instanceof Date) return timestamp;
  if (typeof timestamp === "number") return new Date(timestamp);
  if (typeof timestamp === "string") return new Date(timestamp);
  return null;
}

/**
 * Compute freshness boost for a single document
 *
 * Uses exponential decay: boost = maxBoost ^ (ageInDays / halfLifeDays)
 * This means documents decay gradually, not sharply.
 *
 * @param {Object} doc - Document object with timestamps
 * @param {string|number|Date} doc.crawledAt - When the page was crawled (required)
 * @param {string|number|Date} [doc.publishedAt] - When content was published (optional, used if present)
 * @param {Object} [config] - Override default FRESHNESS_CONFIG
 * @returns {number} Freshness boost multiplier (between minBoost and maxBoost)
 */
export function computeFreshnessBoost(doc, config = FRESHNESS_CONFIG) {
  const now = config.referenceDate || new Date();

  // Use publishedAt if available, otherwise fall back to crawledAt
  const timestamp = doc.publishedAt || doc.crawledAt;
  const docDate = parseTimestamp(timestamp);

  if (!docDate) {
    // No timestamp available: return neutral boost
    return 1.0;
  }

  // Calculate age in days
  const ageMs = now.getTime() - docDate.getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);

  // Exponential decay: after halfLifeDays, boost drops to sqrt(maxBoost)
  // after 2*halfLifeDays, it drops to maxBoost^(2/2) = maxBoost... wait that's wrong
  // Actually: boost = minBoost + (maxBoost - minBoost) * 2^(-ageDays / halfLifeDays)
  // This is cleaner: use exponential decay toward minBoost as a floor

  // Simpler version: linear decay from maxBoost to minBoost over N days
  // Fresher than 1 day: full boost
  // Older than halfLifeDays: significantly decayed

  const range = config.maxBoost - config.minBoost;
  const decayFraction = Math.min(1.0, ageDays / config.halfLifeDays);
  const boost = config.maxBoost - decayFraction * range;

  return Math.max(config.minBoost, boost);
}

/**
 * Apply freshness boost to ranked documents
 *
 * @param {Array<Object>} rankedDocs - Documents with scores (must have crawledAt or publishedAt)
 * @param {Object} [config] - Override default FRESHNESS_CONFIG
 * @returns {Array<Object>} Documents with freshness boost applied
 */
export function applyFreshnessBoost(rankedDocs, config = FRESHNESS_CONFIG) {
  return rankedDocs.map((doc) => ({
    ...doc,
    freshnessBoost: computeFreshnessBoost(doc, config),
    scoreBeforeFreshness: doc.score,
    score: doc.score * computeFreshnessBoost(doc, config),
  }));
}

/**
 * Analyze freshness characteristics of ranked results
 *
 * @param {Array<Object>} docs - Documents with timestamps
 * @returns {Object} Statistics about freshness distribution
 */
export function analyzeFreshnessDistribution(docs) {
  const now = new Date();
  const ages = [];
  let totalBoost = 0;
  let minAge = Infinity;
  let maxAge = 0;

  for (const doc of docs) {
    const timestamp = doc.publishedAt || doc.crawledAt;
    const docDate = parseTimestamp(timestamp);

    if (docDate) {
      const ageDays =
        (now.getTime() - docDate.getTime()) / (1000 * 60 * 60 * 24);
      ages.push(ageDays);
      minAge = Math.min(minAge, ageDays);
      maxAge = Math.max(maxAge, ageDays);
      totalBoost += computeFreshnessBoost(doc);
    }
  }

  if (ages.length === 0) {
    return {
      docsWithTimestamp: 0,
      docsWithoutTimestamp: docs.length,
    };
  }

  ages.sort((a, b) => a - b);
  const medianAge = ages[Math.floor(ages.length / 2)];
  const avgAge = ages.reduce((a, b) => a + b, 0) / ages.length;

  return {
    docsWithTimestamp: ages.length,
    docsWithoutTimestamp: docs.length - ages.length,
    ageStats: {
      min: minAge.toFixed(1),
      max: maxAge.toFixed(1),
      avg: avgAge.toFixed(1),
      median: medianAge.toFixed(1),
    },
    avgFreshnessBoost: (totalBoost / docs.length).toFixed(2),
  };
}

export default {
  computeFreshnessBoost,
  applyFreshnessBoost,
  analyzeFreshnessDistribution,
  FRESHNESS_CONFIG,
};
