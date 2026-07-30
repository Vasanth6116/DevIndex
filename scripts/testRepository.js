import connectDB from "../src/db/connection.js";
import { saveRawPage } from "../src/Crawler/crawlRepository.js";
import mongoose from "mongoose";
await connectDB();

const page = {
  url: "https://react.dev/reference/react",
  domain: "react.dev",
  sourceType: "official_docs",

  rawHtml: "<h1>Hello React</h1>",

  httpStatus: 200,

  etag: "etag123",

  lastModifiedHeader: "Mon, 28 Jul 2026",

  contentHash: "hash123",

  crawledAt: new Date(),

  crawlAttempts: 1,

  lastCrawlError: null,
};

console.log(await saveRawPage(page));

console.log(await saveRawPage(page));

page.rawHtml = "<h1>Hello React Updated</h1>";
page.contentHash = "hash456";

console.log(await saveRawPage(page));
await mongoose.disconnect();
