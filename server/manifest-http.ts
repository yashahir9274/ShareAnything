import type { IncomingMessage, ServerResponse } from "http";
import { isValidNoteId } from "../src/lib/note-types";

/**
 * A web-app manifest per note: /manifest/<noteId>.webmanifest
 *
 * When someone adds a note to their home screen (iPhone, Android, desktop), the app must
 * open THAT note — not "/", which creates a brand-new note. Notifications are tied to the
 * note you turn them on in, so opening a fresh note each time meant they never arrived.
 * Each note gets its own app id, so several notes can be installed side by side.
 */
export function handleManifestRequest(req: IncomingMessage, res: ServerResponse): boolean {
  const match = /^\/manifest\/([^/?#]+)\.webmanifest(?:\?.*)?$/.exec(req.url ?? "");
  if (!match) return false;
  const id = decodeURIComponent(match[1]);
  if (!isValidNoteId(id) || (req.method !== "GET" && req.method !== "HEAD")) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found");
    return true;
  }
  const manifest = {
    id: `/${id}`,
    name: `ShareAnything · /${id}`,
    short_name: id.length <= 12 ? `/${id}` : "ShareAnything",
    description: "A shared note on ShareAnything — write, share files and chat live.",
    start_url: `/${id}`,
    scope: "/",
    display: "standalone",
    background_color: "#090d13",
    theme_color: "#ff5c35",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  const body = JSON.stringify(manifest);
  res.writeHead(200, {
    "Content-Type": "application/manifest+json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
  return true;
}
