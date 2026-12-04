import { createHash, randomBytes, timingSafeEqual } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import {
  DEFAULT_CHAT_SETTINGS,
  GROUP_LIMITS,
  cleanGroupName,
  type ChatGroup,
  type ChatMessage,
  type ChatSettings,
  type ChatUser,
} from "../src/lib/chat";
import { isValidNoteId } from "../src/lib/note-types";

/**
 * Per-note chat structure, in .data/notes/<id>.chatmeta.json:
 *  - the note's owner (whoever created the note): may change the chat settings
 *  - chat settings (do newcomers see earlier messages?)
 *  - people: each id bound to one device key (so nobody can claim someone else's id to read
 *    their private groups), with when they first opened the chat
 *  - private groups: name, creator, members (and when each was added)
 *
 * Keys are SHA-256 hashes of each device's private secret; the secret itself is never stored.
 */

const NOTES_DIR = path.join(process.cwd(), ".data", "notes");
const MAX_PEOPLE = 2000;

type Person = { key: string; firstSeen: string };
type StoredGroup = {
  id: string;
  name: string;
  ownerKey: string;
  owner: ChatUser;
  members: Record<string, { user: ChatUser; addedAt: string }>;
  historyForNew: boolean;
  createdAt: string;
};
type ChatMeta = {
  owner?: { key: string; id: string } | null;
  settings: ChatSettings;
  /** When "newcomers see earlier messages" was switched off: only people first seen after this are affected. */
  historyOffSince?: string | null;
  people: Record<string, Person>;
  groups: StoredGroup[];
};

export class ChatMetaError extends Error {}

const cache = new Map<string, Promise<ChatMeta>>();
const locks = new Map<string, Promise<unknown>>();
/** Who opened a brand-new note first (it becomes theirs once anything is saved). */
const pendingOwner = new Map<string, { key: string; id: string }>();

export function deviceKey(secret: unknown): string | null {
  if (typeof secret !== "string" || secret.length < 32 || secret.length > 128) return null;
  return createHash("sha256").update(secret).digest("hex");
}

function sameKey(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}

function metaPath(noteId: string) {
  if (!isValidNoteId(noteId)) throw new ChatMetaError("Invalid note id");
  return path.join(NOTES_DIR, `${noteId}.chatmeta.json`);
}

function load(noteId: string): Promise<ChatMeta> {
  let entry = cache.get(noteId);
  if (!entry) {
    entry = fs
      .readFile(metaPath(noteId), "utf8")
      .then((raw) => {
        const data = JSON.parse(raw) as Partial<ChatMeta>;
        return {
          owner: data.owner ?? null,
          historyOffSince: data.historyOffSince ?? null,
          settings: { ...DEFAULT_CHAT_SETTINGS, ...(data.settings ?? {}) },
          people: data.people ?? {},
          groups: Array.isArray(data.groups) ? data.groups : [],
        };
      })
      .catch(() => ({ owner: null, settings: { ...DEFAULT_CHAT_SETTINGS }, people: {}, groups: [] }));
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

async function save(noteId: string, meta: ChatMeta) {
  if (!meta.owner && pendingOwner.has(noteId)) meta.owner = pendingOwner.get(noteId)!;
  pendingOwner.delete(noteId);
  cache.set(noteId, Promise.resolve(meta));
  await fs.mkdir(NOTES_DIR, { recursive: true });
  const target = metaPath(noteId);
  const temp = `${target}.${randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(temp, JSON.stringify(meta), "utf8");
  await fs.rename(temp, target);
}

// ---- owner -------------------------------------------------------------------

/** A brand-new note was opened: remember who opened it first (they become its owner). */
export async function noteCreatedBy(noteId: string, secret: unknown, userId: unknown) {
  const key = deviceKey(secret);
  if (!key || typeof userId !== "string") return;
  const meta = await load(noteId);
  if (!meta.owner && !pendingOwner.has(noteId)) pendingOwner.set(noteId, { key, id: userId });
}

/**
 * Is this device the note's owner? The creator; for notes from before owners existed, the
 * password owner (passed in), or nobody yet (then anyone may, and the first to change a
 * setting becomes the owner).
 */
export async function isNoteOwner(noteId: string, secret: unknown, passwordOwnerKey: string | null) {
  const key = deviceKey(secret);
  const meta = await load(noteId);
  const owner = meta.owner?.key ?? pendingOwner.get(noteId)?.key ?? passwordOwnerKey;
  if (!owner) return Boolean(key);
  return sameKey(owner, key);
}

// ---- people --------------------------------------------------------------------

/**
 * Ties an id to this device's key the first time it's used in the note, and records when the
 * person first opened the chat. Returns null if the id already belongs to another device.
 */
export function bindPerson(noteId: string, userId: string, secret: unknown) {
  const key = deviceKey(secret);
  if (!key) return Promise.resolve(null);
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    const existing = meta.people[userId];
    if (existing) return sameKey(existing.key, key) ? { firstSeen: existing.firstSeen } : null;
    const ids = Object.keys(meta.people);
    if (ids.length >= MAX_PEOPLE) {
      // Forget the person seen longest ago (they'll count as new if they come back).
      ids.sort((a, b) => meta.people[a].firstSeen.localeCompare(meta.people[b].firstSeen));
      delete meta.people[ids[0]];
    }
    const firstSeen = new Date().toISOString();
    meta.people[userId] = { key, firstSeen };
    await save(noteId, meta);
    return { firstSeen };
  });
}

// ---- settings --------------------------------------------------------------------

export async function chatSettings(noteId: string): Promise<ChatSettings> {
  return (await load(noteId)).settings;
}

/** Older notes with no owner yet: whoever first makes a group or changes a setting becomes it. */
export function claimOwnerIfUnset(noteId: string, secret: unknown, ownerKeyIfUnset: string | null) {
  const key = deviceKey(secret);
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    if (meta.owner || !key) return;
    meta.owner = pendingOwner.get(noteId) ?? (ownerKeyIfUnset ? { key: ownerKeyIfUnset, id: "" } : { key, id: "" });
    await save(noteId, meta);
  });
}

export function setChatSettings(noteId: string, settings: ChatSettings, secret: unknown, ownerKeyIfUnset: string | null) {
  const key = deviceKey(secret);
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    if (!meta.owner && key) meta.owner = pendingOwner.get(noteId) ?? (ownerKeyIfUnset ? { key: ownerKeyIfUnset, id: "" } : { key, id: "" });
    // Turning it off only affects people who come after: nobody loses what they could already see.
    if (meta.settings.historyForNewcomers && !settings.historyForNewcomers) meta.historyOffSince = new Date().toISOString();
    if (settings.historyForNewcomers) meta.historyOffSince = null;
    meta.settings = { ...meta.settings, ...settings };
    await save(noteId, meta);
    return meta.settings;
  });
}

// ---- who may see a message ----------------------------------------------------------

export type Viewer = { id: string; firstSeen: string } | null;

/** Whether `viewer` may see `message` (groups: members only; history settings applied). */
export async function visibilityFor(noteId: string, viewer: Viewer) {
  const meta = await load(noteId);
  const groups = new Map(meta.groups.map((g) => [g.id, g]));
  return (message: ChatMessage) => {
    const own = viewer && message.author.id === viewer.id;
    if (message.groupId) {
      const group = groups.get(message.groupId);
      const member = viewer ? group?.members[viewer.id] : undefined;
      if (!group || !member) return false;
      return own || group.historyForNew || message.createdAt >= member.addedAt;
    }
    if (meta.settings.historyForNewcomers) return true;
    if (!viewer) return false;
    // People who were already here when it was switched off keep seeing everything.
    if (meta.historyOffSince && viewer.firstSeen < meta.historyOffSince) return true;
    return own || message.createdAt >= viewer.firstSeen;
  };
}

/** Ids of a group's members (to deliver its messages), or null if there's no such group. */
export async function groupMemberIds(noteId: string, groupId: string): Promise<Set<string> | null> {
  const group = (await load(noteId)).groups.find((g) => g.id === groupId);
  return group ? new Set(Object.keys(group.members)) : null;
}

// ---- groups -----------------------------------------------------------------------

function publicGroup(group: StoredGroup): ChatGroup {
  return {
    id: group.id,
    name: group.name,
    owner: group.owner,
    members: Object.values(group.members).map((m) => m.user),
    historyForNew: group.historyForNew,
    createdAt: group.createdAt,
  };
}

/** The groups this person belongs to. */
export async function groupsFor(noteId: string, userId: string | null): Promise<ChatGroup[]> {
  if (!userId) return [];
  return (await load(noteId)).groups.filter((g) => g.members[userId]).map(publicGroup);
}

function cleanMembers(input: unknown, me: ChatUser): ChatUser[] {
  const list = Array.isArray(input) ? input : [];
  const byId = new Map<string, ChatUser>();
  for (const raw of list) {
    const user = raw as Partial<ChatUser>;
    if (typeof user?.id !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(user.id)) continue;
    const name = typeof user.name === "string" ? user.name.trim().slice(0, 40) : "";
    const color = typeof user.color === "string" && /^#[0-9a-f]{6}$/i.test(user.color) ? user.color : "#64748b";
    if (name) byId.set(user.id, { id: user.id, name, color });
  }
  byId.set(me.id, me);
  return [...byId.values()].slice(0, GROUP_LIMITS.membersMax);
}

export function createGroup(
  noteId: string,
  input: { name: unknown; members: unknown; historyForNew: unknown },
  me: ChatUser,
  secret: unknown,
) {
  const key = deviceKey(secret);
  const name = cleanGroupName(input.name);
  if (!key) return Promise.reject(new ChatMetaError("Set your name in Chat first."));
  if (!name) return Promise.reject(new ChatMetaError("Give the group a name."));
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    if (meta.groups.length >= GROUP_LIMITS.groupsPerNote) throw new ChatMetaError("This note has the most groups it can have.");
    const now = new Date().toISOString();
    const group: StoredGroup = {
      id: randomBytes(8).toString("hex"),
      name,
      ownerKey: key,
      owner: me,
      members: Object.fromEntries(cleanMembers(input.members, me).map((user) => [user.id, { user, addedAt: now }])),
      historyForNew: input.historyForNew !== false,
      createdAt: now,
    };
    meta.groups.push(group);
    await save(noteId, meta);
    return { group: publicGroup(group), affected: Object.keys(group.members) };
  });
}

/** Only the group's creator. Returns the group and everyone whose group list changed. */
export function updateGroup(
  noteId: string,
  groupId: unknown,
  input: { name?: unknown; members?: unknown; historyForNew?: unknown },
  secret: unknown,
) {
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    const group = meta.groups.find((g) => g.id === groupId);
    if (!group) throw new ChatMetaError("That group no longer exists.");
    if (!sameKey(group.ownerKey, deviceKey(secret))) throw new ChatMetaError("Only the person who made this group can change it.");
    const before = new Set(Object.keys(group.members));
    if (input.name !== undefined) {
      const name = cleanGroupName(input.name);
      if (!name) throw new ChatMetaError("Give the group a name.");
      group.name = name;
    }
    if (input.historyForNew !== undefined) group.historyForNew = input.historyForNew !== false;
    if (input.members !== undefined) {
      const now = new Date().toISOString();
      const next: StoredGroup["members"] = {};
      for (const user of cleanMembers(input.members, group.owner)) {
        next[user.id] = group.members[user.id] ?? { user, addedAt: now };
      }
      group.members = next;
    }
    await save(noteId, meta);
    const after = Object.keys(group.members);
    return { group: publicGroup(group), affected: [...new Set([...before, ...after])], removed: [...before].filter((id) => !group.members[id]) };
  });
}

/** A member leaves (the creator can't: they delete the group instead). */
export function leaveGroup(noteId: string, groupId: unknown, userId: string) {
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    const group = meta.groups.find((g) => g.id === groupId);
    if (!group || !group.members[userId]) throw new ChatMetaError("You’re not in that group.");
    if (group.owner.id === userId) throw new ChatMetaError("You made this group: delete it instead.");
    delete group.members[userId];
    await save(noteId, meta);
    return { group: publicGroup(group), affected: [...Object.keys(group.members), userId] };
  });
}

/** Only the creator (or the site admin with `force`). Returns who was in it. */
export function deleteGroup(noteId: string, groupId: unknown, secret: unknown, force = false) {
  return withLock(noteId, async () => {
    const meta = await load(noteId);
    const index = meta.groups.findIndex((g) => g.id === groupId);
    if (index < 0) throw new ChatMetaError("That group no longer exists.");
    const group = meta.groups[index];
    if (!force && !sameKey(group.ownerKey, deviceKey(secret))) throw new ChatMetaError("Only the person who made this group can delete it.");
    meta.groups.splice(index, 1);
    await save(noteId, meta);
    return { id: group.id, affected: Object.keys(group.members) };
  });
}

// ---- admin ------------------------------------------------------------------------

export async function adminGroups(noteId: string): Promise<ChatGroup[]> {
  return (await load(noteId)).groups.map(publicGroup);
}

export async function adminDeleteChatMeta(noteId: string) {
  return withLock(noteId, async () => {
    cache.delete(noteId);
    pendingOwner.delete(noteId);
    await fs.rm(metaPath(noteId), { force: true });
  });
}
