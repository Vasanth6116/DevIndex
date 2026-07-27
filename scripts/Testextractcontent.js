import fs from "fs";
import extractContent from "../src/Crawler/extractContent.js";
import fetchPage from "../src/crawler/Fetchpage.js";
/*const rawHtml = fs.readFileSync("https://react.dev/reference/react/useCallback");
const cleanText = extractContent(rawHtml);*/
const html = await fetchPage("https://react.dev/reference/react/useCallback");
const text = extractContent(html);
console.log(text.slice(0, 1000)); // first 500 chars — eyeball it
/*console.log("EXTRACTED CONTENT:\n");
console.log(cleanText);

console.log("\n\n--- Sanity checks ---");
console.log('Contains "Home | Docs"?      ', cleanText.includes("Home | Docs"), "(should be false)");
console.log('Contains "Site Logo"?        ', cleanText.includes("Site Logo"), "(should be false)");
console.log('Contains "Related links"?    ', cleanText.includes("Related links"), "(should be false)");
console.log('Contains "Copyright"?        ', cleanText.includes("Copyright"), "(should be false)");
console.log('Contains "useCallback"?      ', cleanText.includes("useCallback"), "(should be true)");*/
