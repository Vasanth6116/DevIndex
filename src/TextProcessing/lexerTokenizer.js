const TOKEN_PATTERNS = [
  { type: "URL", regex: /https?:\/\/[^\s]+/y },
  { type: "EMAIL", regex: /[\w.+-]+@[\w-]+\.[\w.-]+/y },

  { type: "SPECIAL_LANG", regex: /c\+\+|c#|f#/iy },

  {
    type: "DOTTED_IDENTIFIER",
    regex: /[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)+(?:\(\))?/y,
  },

  { type: "FUNCTION_CALL", regex: /[A-Za-z_$][\w$]*\([^)]*\)/y },

  { type: "WORD", regex: /[A-Za-z0-9_'-]+/y },
];
export default function lexer(str) {
  const tokens = [];
  let pos = 0;
  const len = str.length;
  while (pos < len) {
    const char = str[pos];
    if (/\s/.test(char)) {
      pos++;
      continue;
    }
    let isMatched = false;
    for (const { type, regex } of TOKEN_PATTERNS) {
      regex.lastIndex = pos;
      const match = regex.exec(str);
      if (match && match.index == pos) {
        tokens.push({ value: match[0], type });
        isMatched = true;
        pos += match[0].length;
        break;
      }
    }
    if (!isMatched) {
      pos++;
    }
  }
  return tokens;
}
