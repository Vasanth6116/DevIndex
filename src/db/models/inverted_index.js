import mongoose, { Schema } from "mongoose";
const InvertedIndexSchema = new Schema({
  _id: String, // the stemmed term itself, e.g., "hook"
  documentFrequency: Number,
  postings: [
    {
      docId: ObjectId, // references documents._id
      termFreq: Number,
      positions: [Number],
    },
  ],
});
export const InvertedIndex = mongoose.model("InvertedIndex", InvertedIndexSchema);