import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import type { ChatUser } from "../src/lib/chat";
import { isValidNoteId } from "../src/lib/note-types";

/**
 * People the admin removed from a note. They're sent out at once and can't open the note
 * again from that browser (until the admin allows them back). Saved as
 * .data/notes/<id>.removed.json. People are known by the id their browser keeps, so this is
 * a moderation tool, not a hard ban: someone who clears their browser data comes back as new.
 */

const NOTES_DIR = path.join(process.cwd(), ".data", "notes");
const MAX_PER_NOTE = 500;

export type RemovedEntry = { user: ChatUser; removedAt: string };

const cache = new Map<string, Promise<RemovedEntry[]>>();
const locks = new Map<string, Promise<unknown>>();

function removedPath(noteId: string) {
  if (!isValidNoteId(noteId)) throw new Error("Invalid note id");
  return path.join(NOTES_DIR, `${noteId}.removed.json`);
}

function load(noteId: string): Promise<RemovedEntry[]> {
  let entry = cache.get(noteId);
  if (!entry) {
    entry = fs
      .readFile(removedPath(noteId), "utf8")
      .then((raw) => {
        const list = JSON.parse(raw);
        return Array.isArray(list) ? (list as RemovedEntry[]) : [];
      })
      .catch(() => []);
    cache.set(noteId, entry);
  }
  return entry;
}

function withLock<T>(noteId: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(noteId) ?? Promise.resolve();
  const next = previous.then(task, task);
  locks.set(
    noteId,
    next.catch(() => {}),
  );
  return next;
}

async function save(noteId: string, list: RemovedEntry[]) {
  cache.set(noteId, Promise.resolve(list));
  const target = removedPath(noteId);
  if (!list.length) {
    await fs.rm(target, { force: true });
    return;
  }
  await fs.mkdir(NOTES_DIR, { recursive: true });
  const temp = `${target}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(temp, JSON.stringify(list), "utf8");
  await fs.rename(temp, target);
}

export async function isRemoved(noteId: string, userId: unknown) {
  if (typeof userId !== "string" || !isValidNoteId(noteId)) return false;
  return (await load(noteId)).some((entry) => entry.user.id === userId);
}

export async function removedPeople(noteId: string) {
  if (!isValidNoteId(noteId)) return [];
  return [...(await load(noteId))].sort((a, b) => b.removedAt.localeCompare(a.removedAt));
}

export async function removedIds(noteId: string) {
  return new Set((await removedPeople(noteId)).map((entry) => entry.user.id));
}

export function addRemoved(noteId: string, user: ChatUser) {
  return withLock(noteId, async () => {
    const list = (await load(noteId)).filter((entry) => entry.user.id !== user.id);
    list.push({ user, removedAt: new Date().toISOString() });
    await save(noteId, list.slice(-MAX_PER_NOTE));
  });
}

/** Lets someone back in. Returns false if they weren't removed. */
export function allowBack(noteId: string, userId: string) {
  return withLock(noteId, async () => {
    const list = await load(noteId);
    const kept = list.filter((entry) => entry.user.id !== userId);
    if (kept.length === list.length) return false;
    await save(noteId, kept);
    return true;
  });
}

/** Forgets the list (when the note is deleted). */
export function adminDeleteRemoved(noteId: string) {
  return withLock(noteId, async () => {
    cache.delete(noteId);
    await fs.rm(removedPath(noteId), { force: true });
  });
}
