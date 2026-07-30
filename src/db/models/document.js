import mongoose from mongoose;

const  DocumentSchema = new Schema(  {
    _id: ObjectId,
    rawPageId: ObjectId,             // reference to raw_pages
    url: String,
    title: String,
    snippet: String,                  // short excerpt for search result display
    cleanedText: String,                // full cleaned text (post HTML-extraction, pre-tokenization)
    sourceType: String,                  // "official_docs" | "engineering_blog" | "educational"
    domain: String,
    terms: [String],                      // bookkeeping: every unique stemmed term this doc contributed// (needed for efficient index update/delete — see INDEXING.md §8)
    documentLength: Number,                // total token count, used in BM25 (RANKING.md §5)
    lastUpdatedAt: Date,                    // used for freshness scoring (RANKING.md §6.2)
    indexedAt: Date
  }
);
export const Document = mongoose.model("Document", DocumentSchema);