import { BlockList, isIP } from "net";
import type { IncomingHttpHeaders } from "http";

/**
 * The visitor's address, for rate limits. Never a value the visitor can choose.
 *
 * Without TRUST_PROXY=1 (local development, self-hosting without a proxy): the socket's own address; forwarded
 * headers are ignored.
 *
 * With TRUST_PROXY=1 the app is only reachable through our own reverse proxy, so only what that proxy wrote counts:
 *   1. The LAST address in X-Forwarded-For. Our proxy either replaces the header (production router: Cloudflare's
 *      Cf-Connecting-IP) or appends the address that connected to it (CloudPanel on staging). Anything a client put
 *      in front of it is ignored; the first value, which the code used to read, is the one a client controls.
 *   2. If that address is one of Cloudflare's own, the request came through Cloudflare, and only then is
 *      Cf-Connecting-IP believed. A client that skips Cloudflare and connects to the server directly can send any
 *      Cf-Connecting-IP it likes, but its connection doesn't come from a Cloudflare address, so the header is ignored.
 */
export function clientIp(
  headers: IncomingHttpHeaders,
  socketAddress: string | undefined,
  trustProxy = process.env.TRUST_PROXY === "1"
): string {
  const direct = cleanIp(socketAddress);
  if (!trustProxy) return direct ?? "unknown";
  const chain = headerText(headers["x-forwarded-for"]).split(",");
  const peer = cleanIp(chain[chain.length - 1]) ?? direct;
  if (!peer) return "unknown";
  if (isCloudflareAddress(peer)) {
    const visitor = cleanIp(headerText(headers["cf-connecting-ip"]));
    if (visitor) return visitor;
  }
  return peer;
}

function headerText(value: string | string[] | undefined) {
  return Array.isArray(value) ? value.join(",") : (value ?? "");
}

/** One valid IPv4 or IPv6 address, or undefined. "::ffff:1.2.3.4" becomes "1.2.3.4". */
function cleanIp(value: string | undefined) {
  const text = (value ?? "").trim().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, "");
  return isIP(text) ? text.toLowerCase() : undefined;
}

// https://www.cloudflare.com/ips/ (checked 6 December 2026). If Cloudflare adds a range before this list is updated,
// visitors arriving through it share a rate limit per Cloudflare address; nothing becomes spoofable.
const CLOUDFLARE_V4 = [
  "173.245.48.0/20",
  "103.21.244.0/22",
  "103.22.200.0/22",
  "103.31.4.0/22",
  "141.101.64.0/18",
  "108.162.192.0/18",
  "190.93.240.0/20",
  "188.114.96.0/20",
  "197.234.240.0/22",
  "198.41.128.0/17",
  "162.158.0.0/15",
  "104.16.0.0/13",
  "104.24.0.0/14",
  "172.64.0.0/13",
  "131.0.72.0/22",
];
const CLOUDFLARE_V6 = [
  "2400:cb00::/32",
  "2606:4700::/32",
  "2803:f800::/32",
  "2405:b500::/32",
  "2405:8100::/32",
  "2a06:98c0::/29",
  "2c0f:f248::/32",
];
const cloudflare = new BlockList();
for (const range of CLOUDFLARE_V4) cloudflare.addSubnet(range.split("/")[0], Number(range.split("/")[1]), "ipv4");
for (const range of CLOUDFLARE_V6) cloudflare.addSubnet(range.split("/")[0], Number(range.split("/")[1]), "ipv6");

export function isCloudflareAddress(ip: string) {
  return cloudflare.check(ip, isIP(ip) === 6 ? "ipv6" : "ipv4");
}
