export function isAllowedDomain(url, allowedDomains) {
  if (!url) return false;

  try {
    const hostname = new URL(url).hostname.replace(/^www\./, "");

    return allowedDomains.some(
      (domain) => hostname === domain.replace(/^www\./, ""),
    );
  } catch {
    return false;
  }
}
