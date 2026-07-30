/*
responsibility: multipe urls point to same page so normalise them to a standard form
*/

export function normalizeUrl(href, baseUrl) {
  try {
    if (!href || href.startsWith("#")) {
      return null;
    }
    const url = new URL(href, baseUrl); //URL thorws error when no href so automatically we return null and ignore the page
    // Only crawl HTTP/HTTPS pages
    if (!["http:", "https:"].includes(url.protocol)) {
      return null;
    }
    //lowercase the host name
    url.hostname = url.hostname.toLowerCase();
    //removing #
    url.hash = "";
    //remove tracking parameters
    const trackingParams = ["fbclid", "gclid"];
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith("utm_") || trackingParams.includes(key)) {
        url.searchParams.delete(key);
      }
    }
    //handling trailing slash
    if (url.pathname !== "/" && url.pathname.endsWith("/")) {
      url.pathname = url.pathname.slice(0, -1);
    }
    return url.toString();
  } catch (error) {
    console.log("errrrr..");
    console.error(error);

    return null;
  }
}
