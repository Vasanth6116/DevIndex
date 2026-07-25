import pkg from "natural";
const { PorterStemmer } = pkg;
export default function stemming(tokens) {
  const restokens = [];
  for (const x of tokens) {
    const y = PorterStemmer.stem(x.value);
    x.value = y;
    restokens.push(x);
  }
  return restokens;
}
