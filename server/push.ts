import { promises as fs } from "fs";
import path from "path";
import webpush, { type PushSubscription } from "web-push";
import { isValidNoteId } from "../src/lib/note-types";
import { wantsPush, type NotifyPrefs, type PushPayload, type PushReason } from "../src/lib/push-types";

/**
 * Web Push: notifies people about new chat messages and files even when the note
 * isn't open (phone locked, tab closed). Payloads never contain message text.
 *
 * Keys: VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY, or generated once into .data/vapid.json
 * (keep that file — changing keys silently breaks every existing subscription).
 */

const DATA_DIR = path.join(process.cwd(), ".data");
const NOTES_DIR = path.join(DATA_DIR, "notes");
const KEYS_FILE = path.join(DATA_DIR, "vapid.json");
const MAX_SUBSCRIPTIONS_PER_NOTE = 200;
const MAX_ENDPOINT_LENGTH = 1024;

/** What happened the last time we sent this device a push (for the checks in the app and admin). */
export type DeliveryResult = { at: number; ok: boolean; status?: number; error?: string };

type StoredSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
  userId: string;
  createdAt: number;
  last?: DeliveryResult;
  /** What this device wants to hear about in this note (default: mentions and replies only). */
  prefs?: NotifyPrefs;
};

/** Which push service a device uses, from its endpoint (Apple for iPhone/iPad/Safari). */
export function pushService(endpoint: string) {
  let host = "";
  try {
    host = new URL(endpoint).hostname;
  } catch {
    return "Unknown";
  }
  if (host.endsWith("push.apple.com")) return "Apple";
  if (host.endsWith("googleapis.com")) return "Google";
  if (host.endsWith("mozilla.com")) return "Mozilla";
  if (host.endsWith("notify.windows.com")) return "Microsoft";
  return host;
}

let ready: Promise<string> | null = null;

/** Sets up VAPID once and returns the public key browsers subscribe with. */
export function pushPublicKey(): Promise<string> {
  ready ??= (async () => {
    let keys = { publicKey: process.env.VAPID_PUBLIC_KEY ?? "", privateKey: process.env.VAPID_PRIVATE_KEY ?? "" };
    if (!keys.publicKey || !keys.privateKey) {
      try {
        keys = JSON.parse(await fs.readFile(KEYS_FILE, "utf8"));
      } catch {
        keys = webpush.generateVAPIDKeys();
        await fs.mkdir(DATA_DIR, { recursive: true });
        await fs.writeFile(KEYS_FILE, JSON.stringify(keys), { mode: 0o600 });
      }
    }
    // The "subject" tells push services who to contact; the site URL is enough.
    const subject = process.env.PUBLIC_URL?.startsWith("https://")
      ? process.env.PUBLIC_URL
      : "https://shareanything.yashkumarram.com";
    webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
    return keys.publicKey;
  })();
  return ready;
}

function pushPath(noteId: string) {
  if (!isValidNoteId(noteId)) throw new Error("Invalid note id");
  return path.join(NOTES_DIR, `${noteId}.push.json`);
}

// One write at a time per note.
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(noteId: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(noteId) ?? Promise.resolve();
  const next = previous.then(task, task);
  locks.set(
    noteId,
    next.catch(() => {}),
  );
  return next;
}

async function load(noteId: string): Promise<StoredSubscription[]> {
  try {
    const list = JSON.parse(await fs.readFile(pushPath(noteId), "utf8"));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

async function save(noteId: string, list: StoredSubscription[]) {
  const file = pushPath(noteId);
  if (!list.length) {
    await fs.rm(file, { force: true });
    return;
  }
  await fs.mkdir(NOTES_DIR, { recursive: true });
  const temp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temp, JSON.stringify(list));
  await fs.rename(temp, file);
}

/** Checks a subscription sent by a browser. Only real https push endpoints are accepted. */
export function cleanSubscription(input: unknown): Omit<StoredSubscription, "userId" | "createdAt"> | null {
  if (!input || typeof input !== "object") return null;
  const { endpoint, keys } = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  if (typeof endpoint !== "string" || endpoint.length > MAX_ENDPOINT_LENGTH) return null;
  try {
    const url = new URL(endpoint);
    if (url.protocol !== "https:") return null;
  } catch {
    return null;
  }
  const p256dh = keys?.p256dh;
  const auth = keys?.auth;
  const base64url = /^[A-Za-z0-9_-]{8,200}={0,2}$/;
  if (typeof p256dh !== "string" || typeof auth !== "string" || !base64url.test(p256dh) || !base64url.test(auth)) {
    return null;
  }
  return { endpoint, keys: { p256dh, auth } };
}

export function addSubscription(
  noteId: string,
  userId: string,
  subscription: NonNullable<ReturnType<typeof cleanSubscription>>,
  prefs?: NotifyPrefs | null,
) {
  return withLock(noteId, async () => {
    const all = await load(noteId);
    const previous = all.find((entry) => entry.endpoint === subscription.endpoint);
    const list = all.filter((entry) => entry.endpoint !== subscription.endpoint);
    // Re-saved on every visit: keep when it was first added and how the last push went.
    list.push({
      ...subscription,
      userId,
      createdAt: previous?.userId === userId ? previous.createdAt : Date.now(),
      ...(previous?.last ? { last: previous.last } : {}),
      ...(prefs ? { prefs } : previous?.prefs ? { prefs: previous.prefs } : {}),
    });
    // Oldest go first when a note has too many.
    await save(noteId, list.slice(-MAX_SUBSCRIPTIONS_PER_NOTE));
  });
}

export function removeSubscription(noteId: string, endpoint: string) {
  return withLock(noteId, async () => {
    const list = await load(noteId);
    const kept = list.filter((entry) => entry.endpoint !== endpoint);
    if (kept.length !== list.length) await save(noteId, kept);
  });
}

/** After a new password, people have to opt in again once they've unlocked (except whoever set it). */
export function clearSubscriptions(noteId: string, keepUserIds?: string | Array<string | null | undefined>) {
  const keep = new Set((Array.isArray(keepUserIds) ? keepUserIds : [keepUserIds]).filter((id): id is string => Boolean(id)));
  return withLock(noteId, async () => {
    const list = await load(noteId);
    const kept = list.filter((entry) => keep.has(entry.userId));
    if (kept.length !== list.length) await save(noteId, kept);
  });
}

/**
 * Sends a notification to everyone subscribed to the note except `skipUserIds`
 * (the sender, and people who are looking at the note right now). With `onlyUserIds`,
 * only those people (e.g. the ones @mentioned).
 */
export async function sendPush(
  noteId: string,
  skipUserIds: Set<string>,
  payload: PushPayload,
  onlyUserIds?: Set<string>,
  reason: PushReason = "always",
) {
  const list = await load(noteId);
  const targets = list.filter(
    (entry) =>
      !skipUserIds.has(entry.userId) && (!onlyUserIds || onlyUserIds.has(entry.userId)) && wantsPush(entry.prefs, reason),
  );
  if (!targets.length) return;
  await pushPublicKey();
  const body = JSON.stringify(payload);
  const gone: string[] = [];
  const results = new Map<string, DeliveryResult>();
  await Promise.all(
    targets.map(async (entry) => {
      const subscription = { endpoint: entry.endpoint, keys: entry.keys } as PushSubscription;
      try {
        // Apple refuses our Topic header (400 BadWebPushTopic) although it's valid by the spec.
        // A topic only lets a newer push replace an undelivered older one, so Apple goes without.
        const topic = pushService(entry.endpoint) === "Apple" ? undefined : payload.topic;
        const response = await webpush.sendNotification(subscription, body, { TTL: 60 * 60 * 12, urgency: "high", ...(topic ? { topic } : {}) });
        results.set(entry.endpoint, { at: Date.now(), ok: true, status: response.statusCode });
      } catch (error) {
        const { statusCode: status, body: reply } = error as { statusCode?: number; body?: string };
        // 404/410: the browser dropped this subscription.
        if (status === 404 || status === 410) gone.push(entry.endpoint);
        const detail = (typeof reply === "string" && reply.trim() ? reply.trim() : (error as Error).message).slice(0, 160);
        results.set(entry.endpoint, { at: Date.now(), ok: false, status, error: detail });
        if (status !== 404 && status !== 410) console.warn("push failed", pushService(entry.endpoint), status ?? "", detail);
      }
    }),
  );
  await withLock(noteId, async () => {
    const current = await load(noteId);
    await save(
      noteId,
      current
        .filter((entry) => !gone.includes(entry.endpoint))
        .map((entry) => (results.has(entry.endpoint) ? { ...entry, last: results.get(entry.endpoint) } : entry)),
    );
  });
}

/** This device's subscription in a note: is it saved, and how did the last push go? */
export async function subscriptionStatus(noteId: string, userId: string, endpoint: string) {
  const list = await load(noteId);
  const mine = list.find((entry) => entry.endpoint === endpoint);
  return {
    saved: Boolean(mine),
    savedForYou: Boolean(mine && mine.userId === userId),
    service: pushService(endpoint),
    last: mine?.last ?? null,
    yourDevices: list.filter((entry) => entry.userId === userId).length,
  };
}

/** A note's notification devices for the admin: who, which push service, last result. No endpoints or keys. */
export async function adminDevices(noteId: string) {
  return (await load(noteId)).map((entry) => ({
    userId: entry.userId,
    service: pushService(entry.endpoint),
    createdAt: new Date(entry.createdAt).toISOString(),
    last: entry.last ? { ...entry.last, at: new Date(entry.last.at).toISOString() } : null,
  }));
}

/** Drops one person's subscriptions for a note (they were removed from it). */
export function removeUserSubscriptions(noteId: string, userId: string) {
  return withLock(noteId, async () => {
    const list = await load(noteId);
    const kept = list.filter((entry) => entry.userId !== userId);
    if (kept.length !== list.length) await save(noteId, kept);
  });
}

/** How many push subscriptions a person has for a note (for the "test notification" check). */
export async function countSubscriptions(noteId: string, userId: string) {
  return (await load(noteId)).filter((entry) => entry.userId === userId).length;
}

/** People with at least one push subscription in this note. */
export async function subscribedUserIds(noteId: string) {
  return new Set((await load(noteId)).map((entry) => entry.userId));
}

/**
 * The browser swapped a subscription for a new one (`pushsubscriptionchange`, or noticed by
 * the page): point every note that had the old address at the new one, keeping who it belongs to.
 * Knowing the old endpoint is the proof: it's a long secret URL only that browser had.
 * Returns how many notes were updated.
 */
export async function renewSubscription(oldEndpoint: string, next: NonNullable<ReturnType<typeof cleanSubscription>>) {
  if (oldEndpoint === next.endpoint) return 0;
  let names: string[] = [];
  try {
    names = await fs.readdir(NOTES_DIR);
  } catch {
    return 0;
  }
  let updated = 0;
  for (const name of names) {
    const match = /^(.+)\.push\.json$/.exec(name);
    if (!match || !isValidNoteId(match[1])) continue;
    const noteId = match[1];
    await withLock(noteId, async () => {
      const list = await load(noteId);
      const old = list.find((entry) => entry.endpoint === oldEndpoint);
      if (!old) return;
      const kept = list.filter((entry) => entry.endpoint !== oldEndpoint && entry.endpoint !== next.endpoint);
      kept.push({ ...next, userId: old.userId, createdAt: Date.now() });
      await save(noteId, kept);
      updated++;
    });
  }
  return updated;
}

/** Removes a note's push subscriptions (when the note is deleted). */
export function adminDeletePush(noteId: string) {
  return withLock(noteId, () => save(noteId, []));
}

/** Total push subscriptions across all notes. */
export async function adminPushTotal() {
  let total = 0;
  try {
    for (const name of await fs.readdir(NOTES_DIR)) {
      const match = /^(.+)\.push\.json$/.exec(name);
      if (match) total += (await load(match[1])).length;
    }
  } catch {
    // none
  }
  return total;
}
