import crypto from "crypto";
export function generateContentHash(html) {
  const hash = crypto.createHash("sha256");
  hash.update(html);
  return hash.digest("hex");
}
