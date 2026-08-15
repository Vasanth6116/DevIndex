/**
 * Source Authority Weighting
 *
 * Different sources have different credibility in the developer knowledge vertical:
 * - Official documentation (MDN, React, Node.js) is authoritative and curated
 * - Engineering blogs are high-quality but varied
 * - Tutorial sites like FreeCodeCamp are good introductions but not official
 * - Community content may be outdated or incorrect
 *
 * This module provides a mapping of source types to authority weights,
 * applied as a multiplier to the base ranking score.
 *
 * IMPORTANT: These weights should be tuned by manual evaluation on real queries.
 * See evaluation.js for the evaluation framework.
 */

/**
 * Authority weight configuration
 * Maps sourceType strings (from document metadata) to numeric weights
 *
 * Weights > 1.0 boost documents with higher authority
 * Weights < 1.0 penalize lower-authority sources
 * Weight = 1.0 means no effect (baseline)
 */
export const AUTHORITY_WEIGHTS = {
  // Tier 1: Official, curated documentation - highest trust
  official_docs: 2.5, // MDN Web Docs, React official, Node.js official
  official_documentation: 2.5,

  // Tier 2: High-quality engineering content - trusted
  engineering_blog: 1.8,
  engineering_content: 1.8,
  official_blog: 2.0, // Official teams' blogs are also authoritative
  tech_documentation: 1.7,

  // Tier 3: Educational & tutorial content - good but less authoritative
  tutorial: 1.3,
  learning_resource: 1.3,
  educational: 1.2,
  guide: 1.4,

  // Tier 4: General web content - baseline or below
  community_content: 0.9,
  blog: 1.0, // Generic blogs - baseline
  generic: 1.0, // Unknown/unclassified - baseline
  default: 1.0, // Fallback for undefined sourceType
};

/**
 * Get authority weight for a document's source type
 *
 * @param {string} sourceType - The sourceType field from a document
 * @returns {number} Authority weight multiplier (typically 0.8-2.5)
 */
export function getAuthorityWeight(sourceType) {
  if (!sourceType || typeof sourceType !== "string") {
    return AUTHORITY_WEIGHTS["default"];
  }

  const normalized = sourceType.toLowerCase().trim();
  return AUTHORITY_WEIGHTS[normalized] || AUTHORITY_WEIGHTS["default"];
}

/**
 * Apply authority weighting to ranked documents
 *
 * @param {Array<{docId, score, sourceType}>} rankedDocs - Documents with scores
 * @returns {Array<{docId, score, sourceType, authorityWeight}>} Documents with authority weights applied
 */
export function applyAuthorityWeighting(rankedDocs) {
  return rankedDocs.map((doc) => ({
    ...doc,
    authorityWeight: getAuthorityWeight(doc.sourceType),
    scoreBeforeAuthority: doc.score,
    score: doc.score * getAuthorityWeight(doc.sourceType),
  }));
}

/**
 * Analyze the distribution of source types in ranked results
 * Useful for evaluation and debugging
 *
 * @param {Array<Object>} docs - Documents with sourceType field
 * @returns {Object} Statistics about source type distribution
 */
export function analyzeSourceDistribution(docs) {
  const distribution = {};

  for (const doc of docs) {
    const source = doc.sourceType || "undefined";
    if (!distribution[source]) {
      distribution[source] = {
        count: 0,
        avgScore: 0,
        avgAuthorityWeight: 0,
        examples: [],
      };
    }

    distribution[source].count++;
    distribution[source].avgScore += doc.score;
    distribution[source].avgAuthorityWeight += getAuthorityWeight(
      doc.sourceType,
    );
    if (distribution[source].examples.length < 2) {
      distribution[source].examples.push({
        title: doc.title,
        url: doc.url,
      });
    }
  }

  // Normalize averages
  for (const source of Object.keys(distribution)) {
    const data = distribution[source];
    data.avgScore = data.avgScore / data.count;
    data.avgAuthorityWeight = data.avgAuthorityWeight / data.count;
  }

  return distribution;
}

export default {
  getAuthorityWeight,
  applyAuthorityWeighting,
  analyzeSourceDistribution,
  AUTHORITY_WEIGHTS,
};
