import { getIndexBundle } from "../bootstrap.js";
import pipeline from "../../../../src/TextProcessing/pipeline.js";
import { scoreDocumentsTFIDF } from "../../../../src/ranking/tfidf.js";

/**
 * Search Controller
 *
 * Validates incoming search requests and orchestrates the search flow:
 * 1. Validate query parameters
 * 2. Retrieve the in-memory index (built at startup, reused for all requests)
 * 3. Process query using the shared text processing pipeline
 * 4. Rank documents using TF-IDF
 * 5. Filter by sourceType if provided
 * 6. Sort results
 * 7. Paginate
 * 8. Return formatted response
 */

// Allowed values for sourceType
const ALLOWED_SOURCE_TYPES = [
  "official_docs",
  "engineering_blog",
  "educational",
];

// Allowed sorting options
const ALLOWED_SORT_OPTIONS = ["relevance", "freshness"];

export default async function searchController(req, res) {
  try {
    // ========================================
    // 1. Extract and validate query parameter
    // ========================================
    const query = req.query.q;

    if (!query || typeof query !== "string" || query.trim().length === 0) {
      return res.status(400).json({
        error: "Query parameter 'q' is required.",
      });
    }

    // ========================================
    // 2. Validate and default pagination parameters
    // ========================================
    let page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 10;

    // Validate page
    if (!Number.isInteger(page) || page < 1) {
      return res.status(400).json({
        error: "Parameter 'page' must be a positive integer.",
      });
    }

    // Validate limit
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      return res.status(400).json({
        error: "Parameter 'limit' must be between 1 and 50.",
      });
    }

    // ========================================
    // 3. Validate sourceType filter (optional)
    // ========================================
    let sourceTypeFilter = null;
    if (req.query.sourceType) {
      if (!ALLOWED_SOURCE_TYPES.includes(req.query.sourceType)) {
        return res.status(400).json({
          error: `Invalid sourceType. Must be one of: ${ALLOWED_SOURCE_TYPES.join(", ")}.`,
        });
      }
      sourceTypeFilter = req.query.sourceType;
    }

    // ========================================
    // 4. Validate sort option (optional)
    // ========================================
    const sortOption = req.query.sort || "relevance";
    if (!ALLOWED_SORT_OPTIONS.includes(sortOption)) {
      return res.status(400).json({
        error: `Invalid sort. Must be one of: ${ALLOWED_SORT_OPTIONS.join(", ")}.`,
      });
    }

    // ========================================
    // 5. Measure search time
    // ========================================
    const startTime = Date.now();

    // ========================================
    // 6. Retrieve the cached index bundle
    // ========================================
    const indexBundle = await getIndexBundle();
    const { documents, index, docLengths, totalDocuments } = indexBundle;

    // ========================================
    // 7. Process the query through the pipeline
    // ========================================
    const processedQueryTokens = pipeline(query);
    const queryTerms = processedQueryTokens.map((t) => t.value);

    // Remove duplicate query terms to avoid double-counting
    const uniqueQueryTerms = [...new Set(queryTerms)];

    // ========================================
    // 8. Rank documents using TF-IDF
    // ========================================
    const rankedDocIds = scoreDocumentsTFIDF({
      queryTerms: uniqueQueryTerms,
      index,
      docLengths,
      totalDocuments,
    });

    // ========================================
    // 9. Map doc IDs back to full documents
    // ========================================
    const resultsWithMetadata = rankedDocIds.map(({ docId, score }) => {
      const doc = documents.find((d) => d.id === docId);
      return {
        id: doc?.id,
        title: doc?.title,
        url: doc?.url,
        snippet: doc?.snippet,
        sourceType: doc?.sourceType,
        domain: doc?.domain,
        score,
      };
    });

    // ========================================
    // 10. Filter by sourceType (if provided)
    // ========================================
    let filteredResults = resultsWithMetadata;
    if (sourceTypeFilter) {
      filteredResults = resultsWithMetadata.filter(
        (result) => result.sourceType === sourceTypeFilter,
      );
    }

    // ========================================
    // 11. Sort results
    // ========================================
    if (sortOption === "relevance") {
      // Already sorted by score from TF-IDF, descending
      // No additional sort needed
    } else if (sortOption === "freshness") {
      // For the MVP, we don't have a lastUpdatedAt field in the processed document
      // Sort by document ID as a proxy (not ideal, but valid for MVP)
      // This prevents breaking relevance search; freshness can be enhanced in Phase 2
      // when lastUpdatedAt is added to the processed document structure
      filteredResults.sort((a, b) => b.id.localeCompare(a.id));
    }

    // ========================================
    // 12. Paginate
    // ========================================
    const totalResults = filteredResults.length;
    const totalPages = Math.ceil(totalResults / limit);

    const startIndex = (page - 1) * limit;
    const paginatedResults = filteredResults.slice(
      startIndex,
      startIndex + limit,
    );

    // ========================================
    // 13. Measure total search time
    // ========================================
    const tookMs = Date.now() - startTime;

    // ========================================
    // 14. Return formatted response
    // ========================================
    return res.status(200).json({
      query,
      page,
      limit,
      totalResults,
      totalPages,
      tookMs,
      results: paginatedResults,
    });
  } catch (error) {
    // ========================================
    // Error handling
    // ========================================
    console.error("[Search API] Internal error:", error);
    return res.status(500).json({
      error: "Internal server error.",
    });
  }
}
