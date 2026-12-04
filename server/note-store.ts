import { createHash, createHmac, randomBytes, scrypt, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { promisify } from "util";
import { generateJSON } from "@tiptap/html/server";
import { prosemirrorJSONToYXmlFragment } from "@tiptap/y-tiptap";
import * as Y from "yjs";
import {
  BODY_FIELD,
  META_FIELD,
  TITLE_FIELD,
  createEditorExtensions,
} from "../src/lib/editor-extensions";
import { createNoteId } from "../src/lib/id";
import { NOTE_LIMITS, isValidNoteId, type NoteSnapshot, type PasswordChangeInfo } from "../src/lib/note-types";
import { editorSchema, validateNoteDoc } from "./doc-validator";
import { sanitizeNoteHtml } from "./sanitize";
import { findNewBlocked } from "./blocked-words";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const DATA_DIR = path.join(process.cwd(), ".data");
const NOTES_DIR = path.join(DATA_DIR, "notes");
const SECRET_FILE = path.join(DATA_DIR, "secret.key");
const SAVE_DELAY_MS = 1000;
const IDLE_EVICT_MS = 30 * 60 * 1000;

type PasswordRecord =
  | { kind: "scrypt"; salt: string; hash: string }
  /** Unsalted SHA-256 hex from the old client-side lock; upgraded on first unlock. */
  | { kind: "legacy-sha256"; hash: string };

/** On-disk format (version 2: body, title and settings live in one Yjs document). */
type StoredNoteV2 = {
  version: 2;
  id: string;
  password: PasswordRecord | null;
  relockMinutes?: number | null;
  /** Hash of the private key of whoever set the password: only they can change or remove it. */
  passwordOwner?: string | null;
  /** The owner's identity id (to tell them by notification when someone else resets it). */
  passwordOwnerId?: string | null;
  /** Hashed recovery code shown once when the password was set (for "Forgot password?"). */
  recovery?: PasswordRecord | null;
  /** Who last changed the password, and how (shown on the lock screen). */
  passwordChange?: PasswordChangeInfo | null;
  /** When the owner last opened the note (after a long absence, the recovery code can take it over). */
  ownerSeenAt?: string | null;
  createdAt: string;
  updatedAt: string;
  /** Base64 of Y.encodeStateAsUpdate(doc). */
  ydoc: string;
};

/** Older formats: HTML content, title and monospace stored as plain fields. */
type StoredNoteLegacy = {
  id?: string;
  title?: string;
  content?: string;
  monospace?: boolean;
  password?: PasswordRecord | null;
  passwordHash?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

type LiveNote = {
  id: string;
  doc: Y.Doc;
  password: PasswordRecord | null;
  /** "Lock again after" time for unlocked viewers, in minutes (null = never). */
  relockMinutes: number | null;
  passwordOwner: string | null;
  passwordOwnerId: string | null;
  recovery: PasswordRecord | null;
  passwordChange: PasswordChangeInfo | null;
  ownerSeenAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** False until the first change; untouched notes are never written to disk. */
  exists: boolean;
  dirty: boolean;
  saveTimer: NodeJS.Timeout | null;
  saving: Promise<void>;
  lastActive: number;
};

function notePath(id: string) {
  if (!isValidNoteId(id)) throw new Error("Invalid note id");
  return path.join(NOTES_DIR, `${id}.json`);
}

// ---- legacy conversion -----------------------------------------------------

function htmlToFragment(html: string, fragment: Y.XmlFragment) {
  const json = generateJSON(sanitizeNoteHtml(html), createEditorExtensions());
  prosemirrorJSONToYXmlFragment(editorSchema, json, fragment);
}

function plainTextToFragment(html: string, fragment: Y.XmlFragment) {
  const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  const json = {
    type: "doc",
    content: [{ type: "paragraph", content: text ? [{ type: "text", text }] : [] }],
  };
  prosemirrorJSONToYXmlFragment(editorSchema, json, fragment);
}

function legacyToDoc(data: StoredNoteLegacy): Y.Doc {
  const html = data.content ?? "";
  // Plain text from the very first version had no tags.
  const asHtml = /<[a-z][\s\S]*>/i.test(html)
    ? html
    : `<p>${html.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/\n/g, "<br>")}</p>`;

  const build = (writeBody: (html: string, fragment: Y.XmlFragment) => void) => {
    const doc = new Y.Doc();
    if (data.title) doc.getText(TITLE_FIELD).insert(0, data.title.slice(0, NOTE_LIMITS.titleMax));
    if (data.monospace) doc.getMap(META_FIELD).set("monospace", true);
    if (html.trim()) writeBody(asHtml, doc.getXmlFragment(BODY_FIELD));
    return doc;
  };

  const doc = build(htmlToFragment);
  if (!validateNoteDoc(doc)) return doc;
  // Shouldn't happen after sanitizing, but never load something the validator rejects.
  doc.destroy();
  return build(plainTextToFragment);
}

// ---- load / save -----------------------------------------------------------

const live = new Map<string, Promise<LiveNote>>();

async function loadNote(id: string): Promise<LiveNote> {
  const now = new Date().toISOString();
  const base: LiveNote = {
    id,
    doc: new Y.Doc(),
    password: null,
    relockMinutes: null,
    passwordOwner: null,
    passwordOwnerId: null,
    recovery: null,
    passwordChange: null,
    ownerSeenAt: null,
    createdAt: now,
    updatedAt: now,
    exists: false,
    dirty: false,
    saveTimer: null,
    saving: Promise.resolve(),
    lastActive: Date.now(),
  };

  let raw: string;
  try {
    raw = await fs.readFile(notePath(id), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return base;
    throw error;
  }

  const data = JSON.parse(raw) as StoredNoteV2 | StoredNoteLegacy;
  base.exists = true;
  base.createdAt = data.createdAt ?? now;
  base.updatedAt = data.updatedAt ?? now;

  if ("version" in data && data.version === 2) {
    Y.applyUpdate(base.doc, Buffer.from(data.ydoc, "base64"));
    base.password = data.password;
    base.relockMinutes = data.relockMinutes ?? null;
    base.passwordOwner = data.passwordOwner ?? null;
    base.passwordOwnerId = data.passwordOwnerId ?? null;
    base.recovery = data.recovery ?? null;
    base.passwordChange = data.passwordChange ?? null;
    // Notes from before this was tracked: count the owner as seen now.
    base.ownerSeenAt = data.ownerSeenAt ?? (data.passwordOwner ? now : null);
    return base;
  }

  const legacy = data as StoredNoteLegacy;
  base.doc = legacyToDoc(legacy);
  base.password =
    legacy.password ??
    (legacy.passwordHash ? { kind: "legacy-sha256", hash: legacy.passwordHash } : null);
  base.dirty = true; // rewrite in the new format
  scheduleSave(base);
  return base;
}

function getLive(id: string): Promise<LiveNote> {
  if (!isValidNoteId(id)) return Promise.reject(new Error("Invalid note id"));
  let entry = live.get(id);
  if (!entry) {
    entry = loadNote(id);
    live.set(id, entry);
    entry.catch(() => live.delete(id));
  }
  return entry.then((note) => {
    note.lastActive = Date.now();
    return note;
  });
}

function saveNow(note: LiveNote): Promise<void> {
  if (note.saveTimer) {
    clearTimeout(note.saveTimer);
    note.saveTimer = null;
  }
  // Chain writes so an older snapshot can never land after a newer one.
  note.saving = note.saving.then(async () => {
    if (!note.dirty) return;
    note.dirty = false;
    const stored: StoredNoteV2 = {
      version: 2,
      id: note.id,
      password: note.password,
      relockMinutes: note.relockMinutes,
      passwordOwner: note.passwordOwner,
      passwordOwnerId: note.passwordOwnerId,
      recovery: note.recovery,
      passwordChange: note.passwordChange,
      ownerSeenAt: note.ownerSeenAt,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      ydoc: Buffer.from(Y.encodeStateAsUpdate(note.doc)).toString("base64"),
    };
    try {
      await fs.mkdir(NOTES_DIR, { recursive: true });
      const target = notePath(note.id);
      const temp = `${target}.${randomBytes(6).toString("hex")}.tmp`;
      await fs.writeFile(temp, JSON.stringify(stored), "utf8");
      await fs.rename(temp, target);
      note.exists = true;
    } catch (error) {
      note.dirty = true;
      console.error(`Failed to save note ${note.id}`, error);
    }
  });
  return note.saving;
}

function scheduleSave(note: LiveNote) {
  note.dirty = true;
  if (note.saveTimer) return;
  note.saveTimer = setTimeout(() => void saveNow(note), SAVE_DELAY_MS);
}

/** Writes every unsaved note; call before the process exits. */
export async function flushAllNotes() {
  const notes = await Promise.allSettled(live.values());
  await Promise.all(
    notes.flatMap((result) => (result.status === "fulfilled" ? [saveNow(result.value)] : [])),
  );
}

// Drop idle, saved notes from memory.
setInterval(async () => {
  const cutoff = Date.now() - IDLE_EVICT_MS;
  for (const [id, entry] of live) {
    const note = await entry.catch(() => null);
    if (note && !note.dirty && !note.saveTimer && note.lastActive < cutoff) {
      live.delete(id);
      note.doc.destroy();
    }
  }
}, 60 * 1000).unref();

// ---- access tokens -------------------------------------------------------

let secretPromise: Promise<Buffer> | null = null;
/** The server's signing secret (also used to sign admin sessions). */
export function serverSecret(): Promise<Buffer> {
  return getSecret();
}

function getSecret(): Promise<Buffer> {
  secretPromise ??= (async () => {
    const fromEnv = process.env.SHAREANYTHING_SECRET;
    if (fromEnv) return Buffer.from(fromEnv, "utf8");
    try {
      return Buffer.from(await fs.readFile(SECRET_FILE, "utf8"), "hex");
    } catch {
      const secret = randomBytes(32);
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(SECRET_FILE, secret.toString("hex"), { mode: 0o600 });
      return secret;
    }
  })();
  return secretPromise;
}

/**
 * Access token: "<issued-at>.<signature>". The signature covers the note, its current
 * password and the issue time, so changing the password revokes every token, and the
 * issue time can't be edited to dodge "lock again after".
 */
async function tokenFor(note: LiveNote, issuedAt = Date.now()): Promise<string> {
  if (!note.password) return "";
  const signature = createHmac("sha256", await getSecret())
    .update(`${note.id}\n${note.password.hash}\n${issuedAt}`)
    .digest("base64url");
  return `${issuedAt.toString(36)}.${signature}`;
}

function expiresAt(note: LiveNote, issuedAt: number): number | null {
  return note.relockMinutes ? issuedAt + note.relockMinutes * 60_000 : null;
}

/** Checks a token; returns when it was issued, or null if it's invalid or has expired. */
async function verifyToken(note: LiveNote, token: unknown): Promise<number | null> {
  if (!note.password || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const issuedAt = parseInt(token.slice(0, dot), 36);
  if (!Number.isFinite(issuedAt) || issuedAt > Date.now() + 60_000) return null;
  if (!safeEqual(token, await tokenFor(note, issuedAt))) return null;
  const expiry = expiresAt(note, issuedAt);
  if (expiry !== null && Date.now() >= expiry) return null;
  return issuedAt;
}

/** When access granted at `issuedAt` ends for this note (null = never), for live connections. */
export async function accessExpiry(id: string, issuedAt: number): Promise<number | null> {
  const note = await getLive(id);
  return note.password ? expiresAt(note, issuedAt) : null;
}

function safeEqual(a: string, b: string) {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function hashPassword(password: string): Promise<PasswordRecord> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return { kind: "scrypt", salt: salt.toString("hex"), hash: hash.toString("hex") };
}

async function verifyPassword(record: PasswordRecord, password: string) {
  if (record.kind === "legacy-sha256") {
    const digest = createHash("sha256").update(password).digest("hex");
    return safeEqual(digest, record.hash);
  }
  const hash = await scryptAsync(password, Buffer.from(record.salt, "hex"), 64);
  return safeEqual(hash.toString("hex"), record.hash);
}

export function validatePassword(password: unknown): string | null {
  if (typeof password !== "string") return null;
  const trimmed = password.trim();
  if (trimmed.length < NOTE_LIMITS.passwordMin || trimmed.length > NOTE_LIMITS.passwordMax) {
    return null;
  }
  return trimmed;
}

// ---- public API ----------------------------------------------------------

function snapshot(note: LiveNote): NoteSnapshot {
  return {
    id: note.id,
    locked: note.password !== null,
    relockMinutes: note.password ? note.relockMinutes : null,
    state: Y.encodeStateAsUpdate(note.doc),
    stateVector: Y.encodeStateVector(note.doc),
  };
}

/** `issuedAt` is when this viewer's access started (null for notes without a password). */
export type OpenResult =
  | { status: "open"; note: NoteSnapshot; issuedAt: number | null }
  | { status: "locked" };

/** Returns the note if it is unlocked or `token` grants access. Does not create files. */
export async function openNote(id: string, token?: unknown): Promise<OpenResult> {
  const note = await getLive(id);
  if (!note.password) return { status: "open", note: snapshot(note), issuedAt: null };
  const issuedAt = await verifyToken(note, token);
  if (issuedAt !== null) return { status: "open", note: snapshot(note), issuedAt };
  return { status: "locked" };
}

// ---- new note ids --------------------------------------------------------

/** Ids handed out recently, so two people asking at once can't get the same one. */
const reservedIds = new Map<string, number>();
const RESERVATION_MS = 6 * 60 * 60 * 1000;
const MAX_RESERVATIONS = 100_000;

async function pathExists(target: string) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

/**
 * A brand-new note id that is guaranteed unused: not saved on disk (note or
 * files), not open in memory, and not handed out to anyone else recently.
 */
export async function allocateNoteId(): Promise<string> {
  const now = Date.now();
  for (const [id, at] of reservedIds) {
    if (now - at > RESERVATION_MS) reservedIds.delete(id);
  }
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const id = createNoteId();
    if (reservedIds.has(id) || live.has(id)) continue;
    // Reserve before the async checks so a concurrent call can't pick it too.
    reservedIds.set(id, now);
    // Bound memory if "/" is hammered: drop the oldest reservations (Map keeps insertion order).
    // A dropped one only matters if that exact random id comes up again before anyone saves it.
    while (reservedIds.size > MAX_RESERVATIONS) {
      reservedIds.delete(reservedIds.keys().next().value as string);
    }
    const taken =
      (await pathExists(notePath(id))) ||
      (await pathExists(path.join(NOTES_DIR, `${id}.files.json`))) ||
      (await pathExists(path.join(NOTES_DIR, `${id}.chat.json`)));
    if (!taken) return id;
  }
  throw new Error("Could not allocate a note id");
}

/** True if the note is unlocked or `token` grants access (for HTTP requests). */
export async function checkNoteAccess(id: string, token?: unknown): Promise<boolean> {
  const note = await getLive(id);
  if (!note.password) return true;
  return (await verifyToken(note, token)) !== null;
}

export async function unlockNote(
  id: string,
  password: string,
): Promise<{ token: string; note: NoteSnapshot; issuedAt: number } | null> {
  const note = await getLive(id);
  const record = note.password;
  if (!record || !(await verifyPassword(record, password))) return null;
  if (note.password !== record) return null; // changed while we were hashing
  if (record.kind === "legacy-sha256") {
    note.password = await hashPassword(password);
    scheduleSave(note);
  }
  const issuedAt = Date.now();
  return { token: await tokenFor(note, issuedAt), note: snapshot(note), issuedAt };
}

export class NoteInputError extends Error {}

/**
 * Applies a Yjs update from a client after checking the result on a copy.
 * Throws NoteInputError when the update is rejected; the client should then resync.
 */
export async function applyNoteUpdate(id: string, update: Uint8Array): Promise<void> {
  const note = await getLive(id);
  if (update.byteLength > NOTE_LIMITS.docMaxBytes) throw new NoteInputError("Change is too large");

  const trial = new Y.Doc();
  try {
    Y.applyUpdate(trial, Y.encodeStateAsUpdate(note.doc));
    Y.applyUpdate(trial, update);
    const error = validateNoteDoc(trial);
    if (error) throw new NoteInputError(error);
    const blocked = findNewBlocked(docText(note.doc), docText(trial));
    if (blocked) throw new NoteInputError(`“${blocked}” isn’t allowed here`);
    if (Y.encodeStateAsUpdate(trial).byteLength > NOTE_LIMITS.docMaxBytes) {
      throw new NoteInputError("Note is too large");
    }
  } catch (error) {
    if (error instanceof NoteInputError) throw error;
    throw new NoteInputError("Malformed change");
  } finally {
    trial.destroy();
  }

  Y.applyUpdate(note.doc, update, "client");
  note.updatedAt = new Date().toISOString();
  scheduleSave(note);
}

/** Hash of a device's private key (the identity secret), as stored for ownership checks. */
export function ownerKey(secret: unknown): string | null {
  if (typeof secret !== "string" || secret.length < 32 || secret.length > 128) return null;
  return createHash("sha256").update(secret).digest("hex");
}

const RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
function newRecoveryCode() {
  const bytes = randomBytes(12);
  const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}
function normalizeRecoveryCode(code: unknown) {
  return typeof code === "string" ? code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32) : "";
}

export class PasswordOwnerError extends Error {
  constructor() {
    super("Only the person who set this password can change or remove it.");
  }
}

/** Who may manage this note's password. Notes locked before ownership existed: anyone (once). */
export async function passwordOwnership(id: string, secret: unknown) {
  const note = await getLive(id);
  const key = ownerKey(secret);
  return {
    locked: Boolean(note.password),
    ownerKnown: Boolean(note.passwordOwner),
    mine: Boolean(note.password && (!note.passwordOwner || (key && key === note.passwordOwner))),
    hasRecovery: Boolean(note.recovery),
    change: note.passwordChange,
    ownerId: note.password ? note.passwordOwnerId : null,
  };
}

/** The note's owner: whoever protected it with a password. No password, no owner. */
export async function noteOwner(id: string): Promise<{ key: string | null; id: string | null; locked: boolean }> {
  const note = await getLive(id);
  if (!note.password) return { key: null, id: null, locked: false };
  return { key: note.passwordOwner, id: note.passwordOwnerId, locked: true };
}

/** After this long without the owner opening the note, the recovery code also takes over ownership. */
export const OWNER_IDLE_DAYS = 30;
function ownerIdle(note: LiveNote) {
  const seen = note.ownerSeenAt ? Date.parse(note.ownerSeenAt) : NaN;
  return !note.passwordOwner || (Number.isFinite(seen) && Date.now() - seen > OWNER_IDLE_DAYS * 86_400_000);
}

/** The owner opened the note: remember when (saved at most once an hour). */
export async function markOwnerSeen(id: string, secret: unknown) {
  const note = await getLive(id);
  const key = ownerKey(secret);
  if (!note.password || !key || key !== note.passwordOwner) return;
  const last = note.ownerSeenAt ? Date.parse(note.ownerSeenAt) : 0;
  if (Date.now() - last < 3_600_000) return;
  note.ownerSeenAt = new Date().toISOString();
  note.dirty = true;
  scheduleSave(note);
}

/**
 * The owner hands the note over to someone else in it (`to.key`: that person's device key).
 * The old recovery code stops working; the new owner can make a fresh one. `force`: the site admin.
 */
export async function transferNoteOwner(
  id: string,
  to: { key: string; id: string; name: string },
  options: { secret?: unknown; force?: boolean } = {},
) {
  const note = await getLive(id);
  if (!note.password) throw new NoteInputError("Protect the note with a password first.");
  if (!options.force && (!note.passwordOwner || ownerKey(options.secret) !== note.passwordOwner)) {
    throw new PasswordOwnerError();
  }
  note.passwordOwner = to.key;
  note.passwordOwnerId = to.id;
  note.ownerSeenAt = new Date().toISOString();
  note.recovery = null;
  note.dirty = true;
  await saveNow(note);
}

/** The password owner's key: the fallback note owner for notes from before owners existed. */
export async function passwordOwnerKey(id: string): Promise<string | null> {
  const note = await getLive(id);
  return note.password ? note.passwordOwner : null;
}

/** Who last changed the password (null when the note isn't locked). */
export async function passwordChangeInfo(id: string): Promise<PasswordChangeInfo | null> {
  const note = await getLive(id);
  return note.password ? note.passwordChange : null;
}

/** The owner makes a fresh recovery code (e.g. after someone used the old one). The old one stops working. */
export async function newNoteRecoveryCode(id: string, secret: unknown): Promise<string> {
  const note = await getLive(id);
  if (!note.password) throw new NoteInputError("This note has no password");
  const key = ownerKey(secret);
  if (note.passwordOwner && key !== note.passwordOwner) throw new PasswordOwnerError();
  if (!note.passwordOwner && key) note.passwordOwner = key;
  const code = newRecoveryCode();
  note.recovery = await hashPassword(normalizeRecoveryCode(code));
  note.dirty = true;
  await saveNow(note);
  return code;
}

/**
 * Sets, keeps or removes the password and the "lock again after" time.
 * password: string = new password, null = remove, undefined = keep the current one.
 * Only the device that set the current password may change it (`force`: the site admin).
 * A new password gets a fresh recovery code, returned once.
 */
export async function setNotePassword(
  id: string,
  password: string | null | undefined,
  relockMinutes: number | null,
  options: { secret?: unknown; force?: boolean; by?: { id: string; name: string } | null } = {},
): Promise<{ token: string; issuedAt: number; passwordChanged: boolean; recoveryCode?: string }> {
  const note = await getLive(id);
  if (password === undefined && !note.password) throw new NoteInputError("Set a password first");
  const key = ownerKey(options.secret);
  if (!options.force && note.password && note.passwordOwner && key !== note.passwordOwner) throw new PasswordOwnerError();
  const passwordChanged = password !== undefined;
  let recoveryCode: string | undefined;
  if (password === null) {
    note.password = null;
    note.passwordOwner = null;
    note.passwordOwnerId = null;
    note.recovery = null;
    note.passwordChange = null;
    note.ownerSeenAt = null;
  } else if (password !== undefined) {
    const first = !note.password;
    note.password = await hashPassword(password);
    note.passwordOwner = key;
    note.passwordOwnerId = options.by?.id ?? null;
    note.ownerSeenAt = new Date().toISOString();
    recoveryCode = newRecoveryCode();
    note.recovery = await hashPassword(normalizeRecoveryCode(recoveryCode));
    note.passwordChange = { by: options.by?.name ?? "Someone", at: new Date().toISOString(), how: first ? "protected" : "changed" };
  } else if (!note.passwordOwner && key) {
    note.passwordOwner = key; // an older lock: whoever manages it first owns it
  }
  note.relockMinutes = note.password ? relockMinutes : null;
  note.updatedAt = new Date().toISOString();
  note.dirty = true;
  await saveNow(note);
  const issuedAt = Date.now();
  return { token: await tokenFor(note, issuedAt), issuedAt, passwordChanged, ...(recoveryCode ? { recoveryCode } : {}) };
}

/**
 * "Forgot password?": set a new password with the recovery code, or from the device that set
 * the password (its private key proves it). Returns null when neither matches.
 *
 * The owner stays the owner. Someone else using the code gets in with the new password but
 * no new code: the code is used up, and the owner can make a new one (and is told).
 */
export async function recoverNote(
  id: string,
  proof: { code?: unknown; secret?: unknown },
  newPassword: string,
  by: { id: string; name: string } | null,
): Promise<{
  token: string;
  issuedAt: number;
  note: NoteSnapshot;
  recoveryCode?: string;
  byOwner: boolean;
  ownerId: string | null;
  /** The owner had been away a long time: whoever used the code is the owner now. */
  tookOver?: boolean;
} | null> {
  const note = await getLive(id);
  if (!note.password) return null;
  const key = ownerKey(proof.secret);
  const code = normalizeRecoveryCode(proof.code);
  const isOwner = Boolean(key && note.passwordOwner && key === note.passwordOwner);
  const byCode = code.length >= 8 && note.recovery ? await verifyPassword(note.recovery, code) : false;
  const byDevice = !code && isOwner;
  if (!byCode && !byDevice) return null;
  // Older locks with no owner yet, or an owner away for a long time: whoever resets it becomes the owner.
  const tookOver = !isOwner && byCode && Boolean(key) && ownerIdle(note);
  if (isOwner || tookOver) {
    const previousOwnerId = note.passwordOwnerId;
    const result = await setNotePassword(id, newPassword, note.relockMinutes, { secret: proof.secret, force: true, by });
    note.passwordChange = tookOver
      ? { by: by?.name ?? "Someone", at: new Date().toISOString(), how: "taken-over" }
      : { by: by?.name ?? "The owner", at: new Date().toISOString(), how: "changed" };
    note.dirty = true;
    await saveNow(note);
    return {
      token: result.token,
      issuedAt: result.issuedAt,
      note: snapshot(note),
      recoveryCode: result.recoveryCode,
      byOwner: !tookOver,
      ownerId: tookOver ? previousOwnerId : note.passwordOwnerId,
      ...(tookOver ? { tookOver: true } : {}),
    };
  }
  note.password = await hashPassword(newPassword);
  note.recovery = null; // used up
  note.passwordChange = { by: by?.name ?? "Someone", at: new Date().toISOString(), how: "reset" };
  note.updatedAt = new Date().toISOString();
  note.dirty = true;
  await saveNow(note);
  const issuedAt = Date.now();
  return { token: await tokenFor(note, issuedAt), issuedAt, note: snapshot(note), byOwner: false, ownerId: note.passwordOwnerId };
}

/** How a notification names the note: its title, or "/id" for untitled or password-protected notes. */
export async function noteLabel(id: string): Promise<string> {
  const note = await getLive(id);
  const title = note.password ? "" : note.doc.getText(TITLE_FIELD).toString().trim();
  return title ? title.slice(0, 60) : `/${id}`;
}

/** Plain text of a note (title + body), paragraphs on their own lines. */
export function docText(doc: Y.Doc) {
  const body = doc
    .getXmlFragment(BODY_FIELD)
    .toString()
    .replace(/<[^>]+>/g, "\n")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&");
  return `${doc.getText(TITLE_FIELD).toString()}\n${body}`;
}

// ---- admin ----------------------------------------------------------------

export type AdminNoteSummary = {
  id: string;
  title: string;
  protected: boolean;
  relockMinutes: number | null;
  createdAt: string;
  updatedAt: string;
  textLength: number;
};

/** Ids of every note on disk or open in memory (admin list). */
export async function adminNoteIds(): Promise<string[]> {
  const ids = new Set(live.keys());
  try {
    for (const name of await fs.readdir(NOTES_DIR)) {
      const match = /^([A-Za-z0-9_-]{1,64})\.json$/.exec(name);
      if (match && isValidNoteId(match[1])) ids.add(match[1]);
    }
  } catch {
    // no notes yet
  }
  return [...ids];
}

/** A note's basics without keeping it in memory. Null if it isn't a note file. */
export async function adminNoteSummary(id: string): Promise<AdminNoteSummary | null> {
  const open = live.get(id);
  if (open) {
    const note = await open.catch(() => null);
    if (!note) return null;
    const text = docText(note.doc);
    return {
      id,
      title: note.doc.getText(TITLE_FIELD).toString(),
      protected: Boolean(note.password),
      relockMinutes: note.relockMinutes,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
      textLength: text.trim().length,
    };
  }
  try {
    const stored = JSON.parse(await fs.readFile(notePath(id), "utf8")) as Partial<StoredNoteV2> & {
      title?: string;
      content?: string;
      html?: string;
      passwordHash?: string | null;
    };
    if (stored.version === 2 && typeof stored.ydoc === "string") {
      const doc = new Y.Doc();
      try {
        Y.applyUpdate(doc, Buffer.from(stored.ydoc, "base64"));
        return {
          id,
          title: doc.getText(TITLE_FIELD).toString(),
          protected: Boolean(stored.password),
          relockMinutes: stored.relockMinutes ?? null,
          createdAt: stored.createdAt ?? "",
          updatedAt: stored.updatedAt ?? "",
          textLength: docText(doc).trim().length,
        };
      } finally {
        doc.destroy();
      }
    }
    if ("title" in stored || "content" in stored || "html" in stored) {
      return {
        id,
        title: stored.title ?? "",
        protected: Boolean(stored.password || stored.passwordHash),
        relockMinutes: null,
        createdAt: stored.createdAt ?? "",
        updatedAt: stored.updatedAt ?? "",
        textLength: String(stored.content ?? stored.html ?? "").length,
      };
    }
  } catch {
    // unreadable
  }
  return null;
}

/** Everything about a note's text, for the admin (works on protected notes too). */
export async function adminNoteDetail(id: string) {
  const note = await getLive(id);
  return {
    exists: note.exists,
    title: note.doc.getText(TITLE_FIELD).toString(),
    text: docText(note.doc).split("\n").slice(1).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, 100_000),
    protected: Boolean(note.password),
    relockMinutes: note.relockMinutes,
    createdAt: note.createdAt,
    updatedAt: note.updatedAt,
    ownerId: note.password ? note.passwordOwnerId : null,
    ownerSeenAt: note.password ? note.ownerSeenAt : null,
  };
}

/** Removes a note's document for good (the admin's "Delete note"). */
export async function adminDeleteNote(id: string) {
  if (!isValidNoteId(id)) throw new NoteInputError("Invalid note id");
  const open = live.get(id);
  if (open) {
    live.delete(id);
    const note = await open.catch(() => null);
    if (note) {
      if (note.saveTimer) clearTimeout(note.saveTimer);
      note.saveTimer = null;
      note.dirty = false;
      await note.saving.catch(() => {});
      note.doc.destroy();
    }
  }
  await fs.rm(notePath(id), { force: true });
}
