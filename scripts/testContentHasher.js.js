import { generateContentHash } from "../src/Crawler/contentHasher.js";

const html1 = "<h1>Hello</h1>";

const html2 = "<h1>Hello</h1>";

const html3 = "<h1>Hello World</h1>";

console.log(generateContentHash(html1));

console.log(generateContentHash(html2));

console.log(generateContentHash(html3));