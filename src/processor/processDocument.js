/*
    Responsibility:
    Convert a RawPage document into a searchable document.

    Input:
        RawPage (MongoDB)

    Output:
        {
            id,
            title,
            url,
            text,
            snippet,
            domain,
            sourceType
        }
*/

import * as cheerio from "cheerio";

export default function processDocument(rawPage) {
  const $ = cheerio.load(rawPage.rawHtml);

  // -----------------------------------------
  // Title
  // -----------------------------------------
  const title =
    $("title").first().text().trim() ||
    $("h1").first().text().trim() ||
    "Untitled";

  // -----------------------------------------
  // Prefer <main>, then <article>, then body
  // -----------------------------------------
  let root = $("main");

  if (!root.length) {
    root = $("article");
  }

  if (!root.length) {
    root = $("body");
  }

  // -----------------------------------------
  // Remove unwanted elements
  // -----------------------------------------
  root
    .find(
      "script, style, noscript, svg, nav, footer, header, aside, form, iframe",
    )
    .remove();

  // -----------------------------------------
  // Extract plain text
  // -----------------------------------------
  const text = root.text().replace(/\s+/g, " ").trim();

  // -----------------------------------------
  // Generate snippet
  // -----------------------------------------
  const snippet = text.length > 250 ? text.substring(0, 250) + "..." : text;

  return {
    id: rawPage._id.toString(),

    title,

    url: rawPage.url,

    domain: rawPage.domain,

    sourceType: rawPage.sourceType,

    text,

    snippet,
  };
}
