import { isAllowed } from "../src/crawler/robotsCheck.js";
console.log(await isAllowed("https://react.dev/reference/react"));
console.log(await isAllowed("https://nodejs.org/api/"));
