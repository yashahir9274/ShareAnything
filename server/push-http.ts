import type { IncomingMessage, ServerResponse } from "http";
import { cleanSubscription, pushPublicKey, renewSubscription } from "./push";

/**
 * Plain HTTP push endpoints, for the service worker (it has no socket):
 *   GET  /api/push/key    → { key }  the VAPID public key to subscribe with
 *   POST /api/push/renew  { oldEndpoint, subscription } → { ok, notes }
 * Subscribing to a note still happens over the socket, where note access is checked.
 */

const MAX_BODY = 4096;
const RENEW_LIMIT = 20; // per address per 10 minutes
const renewLog = new Map<string, number[]>();

function send(res: ServerResponse, status: number, body: object) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(text),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(text);
}

function clientAddress(req: IncomingMessage) {
  const forwarded = req.headers["cf-connecting-ip"] ?? req.headers["x-forwarded-for"];
  const value = Array.isArray(forwarded) ? forwarded[0] : forwarded;
  return (value?.split(",")[0].trim() || req.socket.remoteAddress) ?? "unknown";
}

function tooMany(req: IncomingMessage) {
  const now = Date.now();
  const key = clientAddress(req);
  const recent = (renewLog.get(key) ?? []).filter((at) => now - at < 10 * 60_000);
  recent.push(now);
  renewLog.set(key, recent);
  if (renewLog.size > 5000) renewLog.clear();
  return recent.length > RENEW_LIMIT;
}

function readBody(req: IncomingMessage): Promise<string | null> {
  return new Promise((resolve) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", () => resolve(null));
  });
}

export function handlePushRequest(req: IncomingMessage, res: ServerResponse): boolean {
  const url = (req.url ?? "").split("?")[0];
  if (url !== "/api/push/key" && url !== "/api/push/renew") return false;

  if (url === "/api/push/key") {
    if (req.method !== "GET") {
      send(res, 405, { ok: false });
      return true;
    }
    pushPublicKey().then(
      (key) => send(res, 200, { ok: true, key }),
      () => send(res, 503, { ok: false, error: "Push isn’t available" }),
    );
    return true;
  }

  if (req.method !== "POST") {
    send(res, 405, { ok: false });
    return true;
  }
  if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) {
    send(res, 415, { ok: false });
    return true;
  }
  if (tooMany(req)) {
    send(res, 429, { ok: false });
    return true;
  }
  void (async () => {
    const raw = await readBody(req);
    if (raw === null) return send(res, 413, { ok: false });
    let input: { oldEndpoint?: unknown; subscription?: unknown };
    try {
      input = JSON.parse(raw);
    } catch {
      return send(res, 400, { ok: false });
    }
    const next = cleanSubscription(input?.subscription);
    const old = input?.oldEndpoint;
    if (!next || typeof old !== "string" || !cleanSubscription({ endpoint: old, keys: next.keys })) {
      return send(res, 400, { ok: false, error: "Invalid subscription" });
    }
    try {
      send(res, 200, { ok: true, notes: await renewSubscription(old, next) });
    } catch (error) {
      console.error("push renew failed", error);
      send(res, 500, { ok: false });
    }
  })();
  return true;
}
