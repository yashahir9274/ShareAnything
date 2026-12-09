import type { IncomingHttpHeaders } from "http";

/**
 * Should an upload with these headers be accepted? Uploads come from our own page; this refuses cross-site requests
 * a browser makes on behalf of another website.
 *
 * Accepted origins (scheme, host and port must all match):
 *   - PUBLIC_URL's origin (https://shareanything.top in production), and
 *   - the address the request itself came to: the Host header with the scheme the visitor used. Behind our proxies
 *     (TRUST_PROXY=1: Cloudflare → tunnel → nginx sets X-Forwarded-Proto) that scheme is the forwarded one; without a
 *     trusted proxy it's the connection's own (http, or https for TLS). This keeps local, LAN and self-hosted
 *     installs working without configuration.
 *
 * No Origin header at all is accepted on purpose: browsers always send Origin on cross-origin uploads, and scripts
 * (curl, backups, the test suite) don't send one. Those clients could set any Origin they like anyway, so refusing
 * them would add no protection. A browser's `Sec-Fetch-Site` header, when present, must say same-origin.
 */
export function uploadOriginAllowed(
  headers: IncomingHttpHeaders,
  { publicUrl, trustProxy, encrypted }: { publicUrl?: string; trustProxy: boolean; encrypted: boolean },
): boolean {
  // Modern browsers label every request. "same-site" is refused too: a sibling subdomain isn't this app.
  const fetchSite = headerValue(headers["sec-fetch-site"]);
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;

  const origin = headerValue(headers.origin);
  if (origin === undefined) return true;
  const given = normalizeOrigin(origin);
  if (!given) return false; // "null" (sandboxed or privacy-masked pages), garbage, or not http(s)

  const allowed = new Set<string>();
  const fromPublicUrl = publicUrl ? normalizeOrigin(publicUrl) : null;
  if (fromPublicUrl) allowed.add(fromPublicUrl);

  const forwarded = trustProxy ? headerValue(headers["x-forwarded-proto"])?.split(",")[0].trim().toLowerCase() : undefined;
  const scheme = forwarded === "https" || forwarded === "http" ? forwarded : encrypted ? "https" : "http";
  const host = headerValue(headers.host);
  if (host && /^[A-Za-z0-9.\-:[\]]+$/.test(host)) {
    const self = normalizeOrigin(`${scheme}://${host}`);
    if (self) allowed.add(self);
  }
  return allowed.has(given);
}

function headerValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** "HTTPS://Example.com:443" → "https://example.com"; null for anything that isn't a plain http(s) origin. */
function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    // An Origin header is only scheme://host[:port]; a path, query or fragment means it isn't one.
    if (!/^https?:\/\/[^/?#]+\/?$/i.test(value)) return null;
    return url.origin;
  } catch {
    return null;
  }
}
