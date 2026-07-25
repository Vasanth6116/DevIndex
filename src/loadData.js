import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// ES modules don't have __dirname built in (that's a CommonJS-only global).
// This is the standard workaround: get the current file's URL, convert it to
// a real filesystem path, then take its directory.
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * loadData.js
 *
 * Reads every .json file out of the sample-data/ folder and returns them as
 * an array of document objects, each tagged with a stable docId.
 *
 * This is a deliberate stand-in for a real database (MongoDB, per DATABASE.md).
 * Nothing else in the codebase should know or care that the data currently
 * comes from flat JSON files — that's the whole point of isolating this logic
 * in one function. When you build the crawler and switch to MongoDB later,
 * this is the ONLY file that changes.
 */
export default function loadSampleData(
  folderPath = path.join(__dirname, "..", "sample-data"),
) {
  const files = fs
    .readdirSync(folderPath)
    .filter((file) => file.endsWith(".json"));

  return files.map((file, index) => {
    const fullPath = path.join(folderPath, file);
    const raw = fs.readFileSync(fullPath, "utf-8");
    const doc = JSON.parse(raw);

    return {
      id: `doc${index + 1}`,
      ...doc,
    };
  });
}
