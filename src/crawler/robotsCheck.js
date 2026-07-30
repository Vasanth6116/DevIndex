import axios from "axios";
import robotsParser from "robots-parser";
const robotsCache = new Map();
export async function isAllowed(url) {
  //extract the host name;
  const pageUrl = new URL(url);
  const cacheKey = pageUrl.origin;
  //const hostname = new URL(url).hostname;
  let robots = robotsCache.get(cacheKey);
  //let robots = robotsCache.get(hostname);
  if (!robots) {
    const robotsUrl = new URL("/robots.txt", pageUrl).toString();
    //const robotsUrl = `https://${hostname}/robots.txt`;
    try {
      const response = await axios.get(robotsUrl);
      robots = robotsParser(robotsUrl, response.data);
      robotsCache.set(cacheKey, robots);
    } catch (error) {
      if (error.response?.status === 404) {
        return true;
      }
      console.warn(`Failed to fetch robots.txt for ${pageUrl.hostname}`);
      return true;
    }
  }
  return robots.isAllowed(url, "DevIndexBot");
}
