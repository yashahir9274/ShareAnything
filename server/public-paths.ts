import type { IncomingMessage, ServerResponse } from "node:http";
import { PUBLIC_PAGES } from "../src/lib/site";
import { getFile } from "./file-store";

/**
 * URL handling for search engines and visitors, before Next.js sees the request:
 *
 *   /FAQ, /Online-Notepad, …   → 301 to the lowercase public page (otherwise they'd open a note of that name)
 *   /f/<id> for a missing file → rendered as a real 404 (was a 200 page that said "not found")
 *
 * Notes keep working exactly as before: any other path is still a note, created on first visit.
 */

const PAGE_BY_LOWERCASE = new Map(
  PUBLIC_PAGES.filter((page) => page.path !== "/").map((page) => [page.path.toLowerCase(), page.path]),
);

/** A path no route matches, so Next.js answers with its not-found page and HTTP 404. */
const NOT_FOUND_PATH = "/f/_/not-found";

const FILE_PAGE = /^\/f\/([^/]+)\/?$/;

function isRead(req: IncomingMessage) {
  return req.method === "GET" || req.method === "HEAD";
}

/** Sends the 301 for a public page typed in the wrong case. Returns true when it answered. */
export function redirectPublicPageCase(req: IncomingMessage, res: ServerResponse): boolean {
  if (!isRead(req)) return false;
  const url = new URL(req.url ?? "/", "http://local");
  const canonical = PAGE_BY_LOWERCASE.get(url.pathname.toLowerCase());
  if (!canonical || canonical === url.pathname) return false;
  res.writeHead(301, { Location: `${canonical}${url.search}`, "Cache-Control": "public, max-age=3600" });
  res.end();
  return true;
}

/**
 * For /f/<id>: looks the file up and, if it doesn't exist, points the request at a path that renders a 404.
 * Calls `next` either way. Returns false (and doesn't call `next`) for any other path.
 */
export function routeFilePage(req: IncomingMessage, next: () => void): boolean {
  if (!isRead(req)) return false;
  const match = FILE_PAGE.exec(new URL(req.url ?? "/", "http://local").pathname);
  if (!match) return false;
  getFile(decodeURIComponent(match[1]))
    .catch(() => null)
    .then((file) => {
      if (!file) req.url = NOT_FOUND_PATH;
      next();
    });
  return true;
}
