import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_INDEX_PATH = path.join(__dirname, "invertedIndex.json");

export function saveIndex(index, filePath = DEFAULT_INDEX_PATH) {
  fs.writeFileSync(filePath, JSON.stringify(index, null, 2));
  console.log(`Index saved to ${filePath}`);
}

export function loadIndex(filePath = DEFAULT_INDEX_PATH) {
  const raw = fs.readFileSync(filePath, "utf-8");
  return JSON.parse(raw);
}