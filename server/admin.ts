import { createHash, createHmac, randomBytes, timingSafeEqual } from "crypto";
import type { IncomingMessage, ServerResponse } from "http";
import { isValidNoteId } from "../src/lib/note-types";
import { isValidFileId } from "../src/lib/files";
import { adminSocket } from "./admin-hooks";
import { adminPageHtml } from "./admin-page";
import { BLOCKED_LIMITS, findBlocked, getBlockedWords, setBlockedWords } from "./blocked-words";
import { adminChatInfo, adminDeleteChat, adminMessages, adminRemoveMessage } from "./chat-store";
import { adminDeleteNoteFiles, adminFileTotals, deleteFile, listFiles } from "./file-store";
import {
  adminDeleteNote,
  adminNoteDetail,
  transferNoteOwner,
  adminNoteIds,
  adminNoteSummary,
  serverSecret,
  setNotePassword,
} from "./note-store";
import { adminDeletePush, adminDevices, adminPushTotal, subscribedUserIds } from "./push";
import { adminDeleteSeen } from "./seen-store";
import { adminDeleteRemoved, allowBack, removedPeople } from "./removed-store";
import { adminDeleteChatMeta, adminGroups, personKey } from "./chat-meta";
import { cleanUser } from "../src/lib/chat";

/**
 * The admin panel: a separate page at ADMIN_PATH (default "/sa-control-room"), signed in
 * with ADMIN_PASSWORD (at least 10 characters; without it the panel stays off).
 * Everything lives under that one path: the page, and its API at ADMIN_PATH/api/…
 */

const SESSION_COOKIE = "sa_admin";
const SESSION_HOURS = 12;
const RESERVED = ["/api", "/f", "/emoji", "/manifest", "/_next", "/socket.io", "/healthz", "/sw.js"];

export function adminPath() {
  const raw = (process.env.ADMIN_PATH || "/sa-control-room").trim();
  const path = `/${raw.replace(/^\/+|\/+$/g, "")}`;
  const safe = /^\/[A-Za-z0-9_-]{4,64}$/.test(path) && !RESERVED.some((r) => path === r || path.startsWith(`${r}/`));
  return safe ? path : "/sa-control-room";
}

function adminPassword() {
  const value = process.env.ADMIN_PASSWORD ?? "";
  return value.length >= 10 ? value : "";
}

const secure = () => (process.env.PUBLIC_URL ?? "").startsWith("https://");

// ---- sessions ---------------------------------------------------------------

async function sign(expires: number) {
  // Includes a hash of the password, so changing ADMIN_PASSWORD signs everyone out.
  const passwordHash = createHash("sha256").update(adminPassword()).digest("hex");
  return createHmac("sha256", await serverSecret()).update(`admin\n${expires}\n${passwordHash}`).digest("base64url");
}

async function sessionValid(req: IncomingMessage) {
  if (!adminPassword()) return false;
  const cookie = String(req.headers.cookie ?? "")
    .split(/;\s*/)
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`));
  const value = cookie?.slice(SESSION_COOKIE.length + 1) ?? "";
  const [expiresText, signature] = value.split(".");
  const expires = Number(expiresText);
  if (!signature || !Number.isFinite(expires) || expires < Date.now()) return false;
  const expected = Buffer.from(await sign(expires));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function setSessionCookie(res: ServerResponse, value: string, maxAgeSeconds: number) {
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    `Path=${adminPath()}`,
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (secure()) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

// Login attempts: 8 per 10 minutes per visitor.
const attempts = new Map<string, number[]>();
function clientKey(req: IncomingMessage) {
  const forwarded = process.env.TRUST_PROXY === "1" ? String(req.headers["x-forwarded-for"] ?? "").split(",")[0].trim() : "";
  return forwarded || req.socket.remoteAddress || "?";
}
function allowLogin(req: IncomingMessage) {
  const key = clientKey(req);
  const now = Date.now();
  const recent = (attempts.get(key) ?? []).filter((at) => now - at < 10 * 60_000);
  if (recent.length >= 8) return false;
  recent.push(now);
  attempts.set(key, recent);
  if (attempts.size > 5000) attempts.clear();
  return true;
}

// ---- helpers ------------------------------------------------------------------

function sendJson(res: ServerResponse, status: number, data: unknown) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(body);
}

function readJson(req: IncomingMessage, limit = 200_000): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error("Too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function servePage(res: ServerResponse) {
  const nonce = randomBytes(16).toString("base64");
  const body = adminPageHtml({ nonce, basePath: adminPath(), enabled: Boolean(adminPassword()) });
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow",
    "Content-Security-Policy": [
      "default-src 'self'",
      `script-src 'nonce-${nonce}'`,
      "style-src 'unsafe-inline'",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'none'",
      "form-action 'self'",
    ].join("; "),
  });
  res.end(body);
}

// ---- data ---------------------------------------------------------------------

async function notesList() {
  const [ids, files] = await Promise.all([adminNoteIds(), adminFileTotals()]);
  const open = adminSocket()?.openNotes() ?? new Map<string, number>();
  const rows = await Promise.all(
    ids.map(async (id) => {
      const summary = await adminNoteSummary(id);
      if (!summary) return null;
      const chat = await adminChatInfo(id);
      const fileInfo = files.perNote.get(id) ?? { count: 0, bytes: 0 };
      const activity = [summary.updatedAt, chat.lastAt].filter(Boolean).sort().pop() ?? summary.updatedAt;
      return {
        ...summary,
        messages: chat.count,
        files: fileInfo.count,
        fileBytes: fileInfo.bytes,
        online: open.get(id) ?? 0,
        lastActivity: activity,
      };
    }),
  );
  return rows
    .filter((row): row is NonNullable<typeof row> => Boolean(row))
    .sort((a, b) => (b.lastActivity || "").localeCompare(a.lastActivity || ""));
}

async function stats() {
  const [notes, files, pushTotal] = await Promise.all([notesList(), adminFileTotals(), adminPushTotal()]);
  return {
    online: adminSocket()?.onlineCount() ?? 0,
    openNotes: adminSocket()?.openNotes().size ?? 0,
    notes: notes.length,
    protectedNotes: notes.filter((n) => n.protected).length,
    messages: notes.reduce((sum, n) => sum + n.messages, 0),
    files: files.count,
    fileBytes: files.bytes,
    pushDevices: pushTotal,
    blockedWords: getBlockedWords().length,
    gifs: Boolean(process.env.GIPHY_API_KEY),
  };
}

async function deleteWholeNote(id: string) {
  adminSocket()?.noteDeleted(id);
  await adminDeleteNote(id);
  await Promise.all([adminDeleteChat(id), adminDeleteNoteFiles(id), adminDeletePush(id), adminDeleteSeen(id), adminDeleteRemoved(id), adminDeleteChatMeta(id)]);
}

// ---- router -------------------------------------------------------------------

export function handleAdminRequest(req: IncomingMessage, res: ServerResponse): boolean {
  const base = adminPath();
  const url = new URL(req.url ?? "/", "http://local");
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (path !== base && !path.startsWith(`${base}/api/`)) return false;
  if (path === base) {
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return true;
    }
    servePage(res);
    return true;
  }
  void route(req, res, path.slice(`${base}/api`.length), url).catch((error) => {
    console.error("admin request failed", error);
    if (!res.headersSent) sendJson(res, 500, { error: "Something went wrong. Try again." });
  });
  return true;
}

async function route(req: IncomingMessage, res: ServerResponse, path: string, url: URL) {
  const method = req.method ?? "GET";

  if (path === "/login" && method === "POST") {
    if (!adminPassword()) return sendJson(res, 503, { error: "The admin panel is off. Set ADMIN_PASSWORD on the server." });
    if (!allowLogin(req)) return sendJson(res, 429, { error: "Too many tries. Wait 10 minutes and try again." });
    const body = (await readJson(req, 4096).catch(() => ({}))) as { password?: unknown };
    const given = createHash("sha256").update(typeof body.password === "string" ? body.password : "").digest();
    const expected = createHash("sha256").update(adminPassword()).digest();
    if (!timingSafeEqual(given, expected)) return sendJson(res, 401, { error: "That password isn’t right." });
    const expires = Date.now() + SESSION_HOURS * 3600_000;
    setSessionCookie(res, `${expires}.${await sign(expires)}`, SESSION_HOURS * 3600);
    return sendJson(res, 200, { ok: true });
  }

  if (path === "/session" && method === "GET") {
    return sendJson(res, 200, { enabled: Boolean(adminPassword()), signedIn: await sessionValid(req) });
  }

  if (!(await sessionValid(req))) return sendJson(res, 401, { error: "Sign in again." });
  // Changes must come from the admin page itself (blocks cross-site form posts).
  if (method !== "GET" && req.headers["x-admin-request"] !== "1") return sendJson(res, 403, { error: "Forbidden" });

  if (path === "/logout" && method === "POST") {
    setSessionCookie(res, "", 0);
    return sendJson(res, 200, { ok: true });
  }
  if (path === "/stats" && method === "GET") return sendJson(res, 200, await stats());
  if (path === "/notes" && method === "GET") {
    const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const notes = await notesList();
    return sendJson(res, 200, {
      notes: q ? notes.filter((n) => n.id.toLowerCase().includes(q) || n.title.toLowerCase().includes(q)) : notes,
    });
  }

  if (path === "/blocked-words" && method === "GET") {
    return sendJson(res, 200, { words: getBlockedWords(), max: BLOCKED_LIMITS.max });
  }
  if (path === "/blocked-words" && method === "PUT") {
    const body = (await readJson(req).catch(() => ({}))) as { words?: unknown };
    return sendJson(res, 200, { words: await setBlockedWords(body.words) });
  }
  if (path === "/blocked-words/test" && method === "POST") {
    const body = (await readJson(req, 10_000).catch(() => ({}))) as { text?: unknown };
    const text = typeof body.text === "string" ? body.text.slice(0, 2000) : "";
    return sendJson(res, 200, { match: findBlocked(text) });
  }

  const noteMatch = /^\/notes\/([^/]+)(\/.*)?$/.exec(path);
  if (noteMatch) {
    const id = decodeURIComponent(noteMatch[1]);
    const rest = noteMatch[2] ?? "";
    if (!isValidNoteId(id)) return sendJson(res, 400, { error: "Invalid note" });

    if (rest === "" && method === "GET") {
      const [detail, messages, files, notified] = await Promise.all([
        adminNoteDetail(id),
        adminMessages(id).catch(() => []),
        listFiles(id),
        subscribedUserIds(id).catch(() => new Set<string>()),
      ]);
      return sendJson(res, 200, {
        id,
        ...detail,
        messages: messages.slice(-500),
        groups: await adminGroups(id).catch(() => []),
        totalMessages: messages.length,
        files: files.files,
        usage: files.usage,
        notifiedPeople: notified.size,
        online: adminSocket()?.openNotes().get(id) ?? 0,
      });
    }
    if (rest === "" && method === "DELETE") {
      await deleteWholeNote(id);
      return sendJson(res, 200, { ok: true });
    }
    if (rest === "/password" && method === "DELETE") {
      await setNotePassword(id, null, null, { force: true });
      adminSocket()?.passwordRemoved(id);
      return sendJson(res, 200, { ok: true });
    }
    // People: who's here, who was here recently, who was removed.
    if (rest === "/people" && method === "GET") {
      const [live, removed, notified, devices] = await Promise.all([
        adminSocket()?.people(id) ?? { here: [], away: [] },
        removedPeople(id),
        subscribedUserIds(id).catch(() => new Set<string>()),
        adminDevices(id).catch(() => []),
      ]);
      return sendJson(res, 200, {
        here: live.here.map((user) => ({ user, notified: notified.has(user.id) })),
        away: live.away,
        removed,
        devices,
      });
    }
    // Make someone the note's owner (they must have opened its chat, so their device is known).
    if (rest === "/owner" && method === "POST") {
      const body = (await readJson(req, 4096).catch(() => ({}))) as { user?: unknown };
      const user = cleanUser(body.user);
      if (!user) return sendJson(res, 400, { error: "Invalid person" });
      const key = await personKey(id, user.id);
      if (!key) return sendJson(res, 400, { error: user.name + " hasn’t opened this note’s chat yet." });
      try {
        await transferNoteOwner(id, { key, id: user.id, name: user.name }, { force: true });
      } catch (error) {
        return sendJson(res, 400, { error: error instanceof Error ? error.message : "Couldn’t change the owner." });
      }
      adminSocket()?.ownerChanged(id);
      return sendJson(res, 200, { ok: true });
    }
    // Remove a person: sent out now, and kept out of this note.
    if (rest === "/people/remove" && method === "POST") {
      const body = (await readJson(req, 4096).catch(() => ({}))) as { user?: unknown };
      const user = cleanUser(body.user);
      if (!user) return sendJson(res, 400, { error: "Invalid person" });
      if (!adminSocket()) return sendJson(res, 503, { error: "Live connections aren’t ready. Try again." });
      await adminSocket()!.removeUser(id, user);
      return sendJson(res, 200, { ok: true });
    }
    const allowMatch = /^\/people\/([A-Za-z0-9_-]{8,64})\/removed$/.exec(rest);
    if (allowMatch && method === "DELETE") {
      return sendJson(res, 200, { ok: await allowBack(id, allowMatch[1]) });
    }
    // Clear the whole chat (files shared in it stay in Files).
    if (rest === "/messages" && method === "DELETE") {
      const { count } = await adminChatInfo(id);
      await adminDeleteChat(id);
      adminSocket()?.chatCleared(id);
      return sendJson(res, 200, { ok: true, removed: count });
    }
    const messageMatch = /^\/messages\/([a-f0-9]{24})$/.exec(rest);
    if (messageMatch && method === "DELETE") {
      const changed = await adminRemoveMessage(id, messageMatch[1]);
      adminSocket()?.messagesChanged(id, changed);
      return sendJson(res, 200, { ok: true });
    }
    const fileMatch = /^\/files\/([^/]+)$/.exec(rest);
    if (fileMatch && method === "DELETE") {
      if (!isValidFileId(fileMatch[1])) return sendJson(res, 400, { error: "Invalid file" });
      await deleteFile(id, fileMatch[1], { force: true }); // tells everyone in the note itself
      return sendJson(res, 200, { ok: true });
    }
  }

  return sendJson(res, 404, { error: "Not found" });
}

