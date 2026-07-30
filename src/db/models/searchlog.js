import mongoose, { Schema } from "mongoose";
const SeachLogSchema = new Schema({
    
        _id: ObjectId,
        query: String,                  // raw user query, as typed
        processedTerms: [String],         // after text pipeline
        resultCount: Number,
        topResultIds: [ObjectId],
        timestamp: Date,
        sessionId: String                // anonymous session identifier, no user accounts (PRD.md non-goals)
      
});
export const SearchLog = mongoose.model("SearchLog", SeachLogSchema);