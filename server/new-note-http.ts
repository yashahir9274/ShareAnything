import type { IncomingMessage, ServerResponse } from "node:http";
import { allocateNoteId } from "./note-store";

/**
 * New notes get their id here, never in the browser.
 *
 *   GET /new, GET /?new=1   → 307 to a brand-new note
 *   POST /api/notes/new     → { id } (the "New note" buttons)
 *   GET /?app=1             → the start screen (src/app/start), at the same address; the installed app opens it
 *   GET /                   → the home page (src/app/page.tsx), for everyone, so search engines can read it
 */
export function handleNewNoteRequest(req: IncomingMessage, res: ServerResponse): boolean {
  const url = new URL(req.url ?? "/", "http://local");
  const pathname = url.pathname;
  const isGet = req.method === "GET" || req.method === "HEAD";
  const isApi = pathname === "/api/notes/new" && req.method === "POST";
  const isNewPage = isGet && (pathname === "/new" || (pathname === "/" && url.searchParams.has("new")));

  if (isGet && pathname === "/" && url.searchParams.has("app")) {
    // Installed app (manifest start_url and older installs): show the start screen, keep the address.
    req.url = `/start${url.search}`;
    return false;
  }
  if (!isApi && !isNewPage) return false;

  allocateNoteId()
    .then((id) => {
      if (isNewPage) {
        res.writeHead(307, { Location: `/${id}`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" });
        res.end();
        return;
      }
      const body = JSON.stringify({ id });
      res.writeHead(201, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": Buffer.byteLength(body),
        "Cache-Control": "no-store",
      });
      res.end(body);
    })
    .catch((error) => {
      console.error("Could not create a note id", error);
      res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" });
      res.end("Could not create a new note, please try again.");
    });
  return true;
}
