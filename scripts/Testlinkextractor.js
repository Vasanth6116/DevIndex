import { extractLinks } from "../src/Crawler/linkExtractor.js";

const html = `
<html>

<a href="/docs">Docs</a>

<a href="https://react.dev/reference">Reference</a>

<a href="../learn">Learn</a>

<a href="#hooks">Hooks</a>

<a href="mailto:test@gmail.com">Mail</a>

</html>
`;

console.log(extractLinks(html));
