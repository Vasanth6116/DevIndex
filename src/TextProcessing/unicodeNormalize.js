export default function unicodeNormalize(str) {
  if (typeof str !== "string") {
    throw new TypeError("unicodeNormalize:Input must be a string");
  }
  return str.normalize("NFC");
}

