import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import type { ChatUser } from "../src/lib/chat";
import { isValidNoteId } from "../src/lib/note-types";

/**
 * "Last seen" per note: when each person last had the note open. Saved next to the note
 * as .data/notes/<id>.seen.json so it survives restarts and deploys. Phones close the live
 * connection as soon as an app goes to the background, so this is how people show as
 * "Away · last seen 5 min ago" instead of simply vanishing.
 */

const NOTES_DIR = path.join(process.cwd(), ".data", "notes");
const MAX_PEOPLE = 200;
const SAVE_DELAY_MS = 2000;

export type SeenEntry = { user: ChatUser; lastSeen: string };
type SeenFile = Record<string, SeenEntry>;

const cache = new Map<string, Promise<SeenFile>>();
const timers = new Map<string, NodeJS.Timeout>();

function seenPath(noteId: string) {
  if (!isValidNoteId(noteId)) throw new Error("Invalid note id");
  return path.join(NOTES_DIR, `${noteId}.seen.json`);
}

function load(noteId: string): Promise<SeenFile> {
  let entry = cache.get(noteId);
  if (!entry) {
    entry = fs
      .readFile(seenPath(noteId), "utf8")
      .then((raw) => JSON.parse(raw) as SeenFile)
      .catch(() => ({}));
    cache.set(noteId, entry);
  }
  return entry;
}

async function save(noteId: string) {
  const data = await load(noteId);
  await fs.mkdir(NOTES_DIR, { recursive: true });
  const target = seenPath(noteId);
  const temp = `${target}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(temp, JSON.stringify(data), "utf8");
  await fs.rename(temp, target);
}

/** Records that this person was in the note just now (called when they leave). */
export async function markSeen(noteId: string, user: ChatUser) {
  if (!isValidNoteId(noteId)) return;
  const data = await load(noteId);
  data[user.id] = { user, lastSeen: new Date().toISOString() };
  const ids = Object.keys(data);
  if (ids.length > MAX_PEOPLE) {
    // Forget the people seen longest ago.
    ids
      .sort((a, b) => Date.parse(data[a].lastSeen) - Date.parse(data[b].lastSeen))
      .slice(0, ids.length - MAX_PEOPLE)
      .forEach((id) => delete data[id]);
  }
  clearTimeout(timers.get(noteId));
  timers.set(
    noteId,
    setTimeout(() => {
      timers.delete(noteId);
      void save(noteId).catch((error) => console.warn("Couldn’t save last-seen", (error as Error).message));
    }, SAVE_DELAY_MS),
  );
}

export async function seenPeople(noteId: string): Promise<SeenEntry[]> {
  if (!isValidNoteId(noteId)) return [];
  return Object.values(await load(noteId));
}

/** Saves anything still waiting (on shutdown). */
export async function flushSeen() {
  const pending = [...timers.keys()];
  for (const noteId of pending) {
    clearTimeout(timers.get(noteId));
    timers.delete(noteId);
  }
  await Promise.all(pending.map((noteId) => save(noteId).catch(() => {})));
}

/** Forgets a note's last-seen times (when the note is deleted). */
export async function adminDeleteSeen(noteId: string) {
  clearTimeout(timers.get(noteId));
  timers.delete(noteId);
  cache.delete(noteId);
  await fs.rm(seenPath(noteId), { force: true });
}
