import mongoose, { Schema } from "mongoose";
const RawPageSchema = new Schema(
  {
    url: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },

    domain: {
      type: String,
      required: true,
      index: true,
    },

    sourceType: {
      type: String,
      required: true,
    },

    rawHtml: {
      type: String,
      required: true,
    },

    httpStatus: Number,

    lastModifiedHeader: String,

    etag: String,

    contentHash: {
      type: String,
      required: true,
    },

    crawledAt: {
      type: Date,
      default: Date.now,
    },

    crawlAttempts: {
      type: Number,
      default: 1,
    },

    lastCrawlError: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

export default mongoose.model("RawPage", RawPageSchema);
