import connectDB from "../db/connection.js";
import crawlSources from "../../config/crawlSoruce.js";
import { crawlDomain } from "./crawlDomain.js";

export async function crawlAllDomains() {
  //--------------------------------------------------
  // Connect to MongoDB
  //--------------------------------------------------

  await connectDB();

  console.log("\n========================================");
  console.log("DevIndex Crawler Started");
  console.log("========================================\n");

  //--------------------------------------------------
  // Overall Statistics
  //--------------------------------------------------

  const overallStats = {
    domains: 0,
    crawled: 0,
    created: 0,
    updated: 0,
    unchanged: 0,
    failed: 0,
  };

  //--------------------------------------------------
  // Crawl every configured source
  //--------------------------------------------------

  for (const source of crawlSources) {
    console.log(`\nCrawling: ${source.name}`);
    console.log(`Seed URL : ${source.seedUrl}`);

    try {
      const stats = await crawlDomain(source);

      console.table(stats);

      overallStats.domains++;

      overallStats.crawled += stats.crawled;
      overallStats.created += stats.created;
      overallStats.updated += stats.updated;
      overallStats.unchanged += stats.unchanged;
      overallStats.failed += stats.failed;
    } catch (error) {
        console.error(error);
      console.error(`Failed to crawl ${source.name}: ${error.message}`);

      overallStats.domains++;
      overallStats.failed++;
    }
  }

  //--------------------------------------------------
  // Final Summary
  //--------------------------------------------------

  console.log("\n========================================");
  console.log("Crawler Finished");
  console.log("========================================");

  console.table(overallStats);

  return overallStats;
}
