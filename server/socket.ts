import type { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import {
  NOTE_LIMITS,
  cleanRelockMinutes,
  isValidNoteId,
  type LockStateEvent,
  type LockedEvent,
  type JoinResult,
  type SetPasswordResult,
  type RecoverResult,
  type UnlockResult,
  type UpdateResult,
  type YUpdatePayload,
  type YUpdateRequest,
} from "../src/lib/note-types";
import {
  NoteInputError,
  accessExpiry,
  applyNoteUpdate,
  openNote,
  setNotePassword,
  PasswordOwnerError,
  OWNER_IDLE_DAYS,
  passwordOwnership,
  passwordChangeInfo,
  noteOwner,
  markOwnerSeen,
  transferNoteOwner,
  newNoteRecoveryCode,
  recoverNote,
  unlockNote,
  noteLabel,
  validatePassword,
} from "./note-store";
import {
  addSubscription,
  cleanSubscription,
  clearSubscriptions,
  countSubscriptions,
  pushPublicKey,
  removeSubscription,
  removeUserSubscriptions,
  sendPush,
  subscribedUserIds,
  subscriptionStatus,
} from "./push";
import { markSeen, seenPeople } from "./seen-store";
import { addRemoved, isRemoved, removedIds } from "./removed-store";
import { blockedMessage, findBlocked, maskBlocked } from "./blocked-words";
import { setAdminSocketHooks } from "./admin-hooks";
import { adminNoteSummary } from "./note-store";

/** A name shown to others, with blocked words starred out. */
function shownUser<T extends { name: string }>(user: T): T {
  const name = maskBlocked(user.name);
  return name === user.name ? user : { ...user, name };
}
import { cleanNotifyPrefs, type PushPayload, type PushReason } from "../src/lib/push-types";
import { cleanGif } from "../src/lib/gifs";
import { FileError, deleteFile, fileEvents, listFiles, renameFile } from "./file-store";
import { isValidFileId, type FileEvent } from "../src/lib/files";
import {
  CHAT_LIMITS,
  cleanUser,
  cleanName,
  type ChatAttachment,
  type ChatMessage,
  type AwayUser,
  type ChatUser,
  type PresenceList,
  type TypingEvent,
} from "../src/lib/chat";
import { ChatError, addMessage, deleteForEveryone, editMessage, getMessage, recentMessages, removeGroupMessages, toggleReaction, visibleMessages } from "./chat-store";
import {
  ChatMetaError,
  bindPerson,
  chatSettings,
  createGroup,
  deleteGroup,
  groupMemberIds,
  groupsFor,
  isNoteOwner,
  leaveGroup,
  personKey,
  setChatSettings,
  updateGroup,
  visibilityFor,
} from "./chat-meta";

type SocketData = {
  access: Set<string>;
  /** When each note's access was granted (token issue time); null = note has no password. */
  grants: Map<string, number | null>;
  /** "Lock again after" timers per note. */
  timers: Map<string, NodeJS.Timeout>;
  /** Notes this connection is looking at right now, and which tab (chat / files / document). */
  looking: Map<string, string>;
  /** Per note: the chat id this connection proved it owns (its device key matched). Groups use it. */
  chatIds: Map<string, string>;
};

/** setTimeout can't wait longer than ~24.8 days; longer waits re-check when they fire. */
const MAX_TIMER_MS = 2 ** 31 - 1;
type AppSocket = Socket & { data: SocketData };
type Ack<T> = (result: T) => void;

function roomName(noteId: string) {
  return `note:${noteId}`;
}

// ---- unlock brute-force guard ---------------------------------------------

const UNLOCK_WINDOW_MS = 5 * 60 * 1000;
const UNLOCK_MAX_ATTEMPTS = 10;
const unlockAttempts = new Map<string, { count: number; resetAt: number }>();

function allowUnlockAttempt(key: string) {
  const now = Date.now();
  const entry = unlockAttempts.get(key);
  if (!entry || entry.resetAt < now) {
    unlockAttempts.set(key, { count: 1, resetAt: now + UNLOCK_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= UNLOCK_MAX_ATTEMPTS;
}

setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of unlockAttempts) {
    if (entry.resetAt < now) unlockAttempts.delete(key);
  }
}, UNLOCK_WINDOW_MS).unref();

// ---------------------------------------------------------------------------

function safeAck<T>(ack: unknown): Ack<T> {
  return typeof ack === "function" ? (ack as Ack<T>) : () => {};
}

function toBytes(value: unknown): Uint8Array | null {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return null;
}

const NO_OWNER_YET = "Protect this note with a password first: whoever protects it becomes its owner.";

export function attachSocketServer(httpServer: HttpServer) {
  const io = new Server(httpServer, {
    // Same origin as the web app; only allow an extra origin when explicitly configured.
    cors: process.env.SOCKET_CORS_ORIGIN
      ? { origin: process.env.SOCKET_CORS_ORIGIN.split(",") }
      : undefined,
    // Notes are text (media is uploaded over HTTP); leave headroom over the doc cap.
    maxHttpBufferSize: NOTE_LIMITS.docMaxBytes + 256 * 1024,
    // Don't kill upgrade requests that belong to Next.js (dev HMR).
    destroyUpgrade: false,
  });

  // ---- presence: who is viewing each note (in memory, per connection) ----
  const presence = new Map<string, Map<string, ChatUser>>();

  function presenceList(noteId: string): ChatUser[] {
    // One entry per person, even with the note open in several tabs.
    const unique = new Map<string, ChatUser>();
    for (const user of presence.get(noteId)?.values() ?? []) unique.set(user.id, user);
    return [...unique.values()];
  }

  const AWAY_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

  /** Who's been here recently but isn't now: from "last seen" and from who wrote in the chat. */
  async function awayList(noteId: string, onlineIds: Set<string>): Promise<AwayUser[]> {
    const people = new Map<string, { user: ChatUser; lastSeen: number }>();
    const note = (user: ChatUser, at: number) => {
      if (onlineIds.has(user.id) || !Number.isFinite(at)) return;
      const current = people.get(user.id);
      // Keep the latest time, and the name/colour they used most recently.
      if (!current || at > current.lastSeen) people.set(user.id, { user, lastSeen: at });
    };
    for (const entry of await seenPeople(noteId)) note(entry.user, Date.parse(entry.lastSeen));
    // Main chat only: being active in a private group isn't shown to everyone.
    for (const message of await recentMessages(noteId).catch(() => [])) {
      if (!message.groupId) note(message.author, Date.parse(message.createdAt));
    }
    const notified = await subscribedUserIds(noteId).catch(() => new Set<string>());
    // People the admin removed don't show up as "away".
    for (const id of await removedIds(noteId).catch(() => new Set<string>())) people.delete(id);
    const cutoff = Date.now() - AWAY_WINDOW_MS;
    return [...people.values()]
      .filter((p) => p.lastSeen >= cutoff)
      .sort((a, b) => b.lastSeen - a.lastSeen)
      .slice(0, 50)
      .map((p) => ({ user: p.user, lastSeen: new Date(p.lastSeen).toISOString(), notified: notified.has(p.user.id) }));
  }

  function broadcastPresence(noteId: string) {
    const users = presenceList(noteId);
    void awayList(noteId, new Set(users.map((u) => u.id)))
      .catch(() => [] as AwayUser[])
      .then((away) => {
        io.to(roomName(noteId)).emit("note:presence", {
          noteId,
          // Recomputed, in case someone joined or left while "away" was loading.
          users: presenceList(noteId),
          away: away.filter((a) => !presenceList(noteId).some((u) => u.id === a.user.id)),
        } satisfies PresenceList);
      });
  }

  function setPresence(socketId: string, noteId: string, user: ChatUser | null) {
    let entries = presence.get(noteId);
    if (user) {
      if (!entries) presence.set(noteId, (entries = new Map()));
      entries.set(socketId, user);
    } else if (entries) {
      const leaving = entries.get(socketId);
      entries.delete(socketId);
      if (!entries.size) presence.delete(noteId);
      // Last tab of theirs closed: remember when we last saw them.
      if (leaving && ![...(entries?.values() ?? [])].some((u) => u.id === leaving.id)) {
        void markSeen(noteId, leaving).then(() => broadcastPresence(noteId));
        return;
      }
    }
    broadcastPresence(noteId);
  }

  // ---- push notifications (people who aren't looking at the note) ----
  /** People with the note open and in front of them: they see it live, so no push. */
  /**
   * People who are looking at the very tab this notification is about (Chat for messages,
   * Files for files): they see it live, so no push. On another tab of the note, they still get one.
   */
  async function lookingUserIds(noteId: string, kind: "chat" | "files") {
    const ids = new Set<string>();
    const entries = presence.get(noteId);
    if (!entries) return ids;
    for (const other of (await io.in(roomName(noteId)).fetchSockets()) as unknown as AppSocket[]) {
      const user = entries.get(other.id);
      if (user && other.data.looking?.get(noteId) === kind) ids.add(user.id);
    }
    return ids;
  }

  async function notifyNote(
    noteId: string,
    actorId: string | undefined,
    kind: "chat" | "files",
    body: string,
    audience: { only?: Set<string>; skip?: Set<string>; messageId?: string; reason?: PushReason } = {},
  ) {
    try {
      const skip = await lookingUserIds(noteId, kind);
      if (actorId) skip.add(actorId);
      for (const id of audience.skip ?? []) skip.add(id);
      const label = await noteLabel(noteId);
      const base = (process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");
      const payload: PushPayload = {
        title: kind === "chat" ? `New message · ${label}` : `New file · ${label}`,
        body,
        tag: `${kind}:${noteId}`,
        // Chat links point at the message, so tapping the notification scrolls to it.
        url: `${base}/${noteId}#${kind}${kind === "chat" && audience.messageId ? `/${audience.messageId}` : ""}`,
        topic: `${kind}-${noteId}`.slice(0, 32),
      };
      await sendPush(noteId, skip, payload, audience.only, audience.reason ?? "message");
    } catch (error) {
      console.warn("push notify failed", (error as Error).message);
    }
  }

  // Reactions: 30 per 10 seconds per connection.
  const reactLog = new Map<string, number[]>();
  function allowReact(socketId: string) {
    const now = Date.now();
    const recent = (reactLog.get(socketId) ?? []).filter((at) => now - at < 10_000);
    if (recent.length >= 30) return false;
    recent.push(now);
    reactLog.set(socketId, recent);
    return true;
  }

  // Chat send limit: 12 messages per 10 seconds per connection.
  const sendLog = new Map<string, number[]>();
  function allowSend(socketId: string) {
    const now = Date.now();
    const recent = (sendLog.get(socketId) ?? []).filter((at) => now - at < 10_000);
    if (recent.length >= 12) {
      sendLog.set(socketId, recent);
      return false;
    }
    recent.push(now);
    sendLog.set(socketId, recent);
    return true;
  }

  /** The real socket object (fetchSockets returns lightweight copies). */
  function realSocket(id: string) {
    return io.sockets.sockets.get(id) as AppSocket | undefined;
  }

  function clearTimer(socket: AppSocket, noteId: string) {
    const timer = socket.data.timers.get(noteId);
    if (timer) clearTimeout(timer);
    socket.data.timers.delete(noteId);
  }

  /** Takes away a viewer's access to a note; their page shows the lock screen. */
  function revoke(socket: AppSocket, noteId: string, reason: LockedEvent["reason"], change?: LockedEvent["change"]) {
    clearTimer(socket, noteId);
    socket.data.access.delete(noteId);
    socket.data.grants.delete(noteId);
    void socket.leave(roomName(noteId));
    setPresence(socket.id, noteId, null);
    socket.emit("note:locked", { noteId, reason, change } satisfies LockedEvent);
  }

  /** Sends one connection out of a note: the admin removed this person. */
  function kickSocket(socket: AppSocket, noteId: string) {
    clearTimer(socket, noteId);
    socket.data.access.delete(noteId);
    socket.data.grants.delete(noteId);
    socket.data.looking.delete(noteId);
    void socket.leave(roomName(noteId));
    setPresence(socket.id, noteId, null);
    socket.emit("note:removed", { noteId });
  }

  /** Removes a person from a note: every tab of theirs is sent out now. */
  async function kickUser(noteId: string, userId: string) {
    const entries = presence.get(noteId);
    for (const remote of await io.in(roomName(noteId)).fetchSockets()) {
      if (entries?.get(remote.id)?.id !== userId) continue;
      const socket = realSocket(remote.id);
      if (socket) kickSocket(socket, noteId);
    }
  }

  /** Locks the viewer out again when their unlock expires ("lock again after"). */
  async function scheduleExpiry(socket: AppSocket, noteId: string) {
    clearTimer(socket, noteId);
    const issuedAt = socket.data.grants.get(noteId);
    if (issuedAt === null || issuedAt === undefined) return;
    const expiry = await accessExpiry(noteId, issuedAt);
    if (expiry === null || !socket.data.access.has(noteId)) return;
    const delay = expiry - Date.now();
    if (delay <= 0) return revoke(socket, noteId, "expired");
    socket.data.timers.set(
      noteId,
      setTimeout(() => void scheduleExpiry(socket, noteId), Math.min(delay, MAX_TIMER_MS)),
    );
  }

  async function grantAccess(socket: AppSocket, noteId: string, issuedAt: number | null) {
    socket.data.access.add(noteId);
    socket.data.grants.set(noteId, issuedAt);
    await socket.join(roomName(noteId));
    await scheduleExpiry(socket, noteId);
  }

  function hasAccess(socket: AppSocket, noteId: unknown): noteId is string {
    return isValidNoteId(noteId) && socket.data.access.has(noteId);
  }

  /** Everyone else viewing a note (real sockets). */
  async function othersInRoom(noteId: string, except: AppSocket) {
    const sockets = await io.in(roomName(noteId)).fetchSockets();
    return sockets
      .filter((remote) => remote.id !== except.id)
      .map((remote) => realSocket(remote.id))
      .filter((socket): socket is AppSocket => Boolean(socket));
  }

  // ---- chat delivery: the main chat goes to everyone in the note, a group only to its members ----

  /** Sends a chat event. With a groupId, only to connections that proved they're a member. */
  async function emitChat(noteId: string, event: string, payload: object, groupId?: string, exceptSocketId?: string) {
    if (!groupId) {
      io.to(roomName(noteId)).emit(event, payload);
      return;
    }
    const members = await groupMemberIds(noteId, groupId);
    if (!members) return;
    for (const remote of await io.in(roomName(noteId)).fetchSockets()) {
      if (remote.id === exceptSocketId) continue;
      const socket = realSocket(remote.id);
      const id = socket?.data.chatIds?.get(noteId);
      if (socket && id && members.has(id)) socket.emit(event, payload);
    }
  }

  /** May this connection see (and so react to / edit / delete) this message? */
  async function canUseMessage(socket: AppSocket, noteId: string, messageId: unknown) {
    const message = await getMessage(noteId, messageId);
    if (!message) return true; // the store explains what's wrong
    if (!message.groupId) return true;
    const id = socket.data.chatIds.get(noteId);
    const members = await groupMemberIds(noteId, message.groupId);
    return Boolean(id && members?.has(id));
  }

  /** Tells these people their group list changed (they get only the groups they're in). */
  async function refreshGroups(noteId: string, userIds: string[], deletedGroup?: string) {
    const wanted = new Set(userIds);
    for (const remote of await io.in(roomName(noteId)).fetchSockets()) {
      const socket = realSocket(remote.id);
      const id = socket?.data.chatIds?.get(noteId);
      if (!socket || !id || !wanted.has(id)) continue;
      socket.emit("note:chat-groups", { noteId, groups: await groupsFor(noteId, id), ...(deletedGroup ? { deletedGroup } : {}) });
    }
  }

  io.on("connection", (rawSocket) => {
    const socket = rawSocket as AppSocket;
    socket.data.access = new Set();
    socket.data.grants = new Map();
    socket.data.timers = new Map();
    socket.data.looking = new Map();
    socket.data.chatIds = new Map();
    // Only trust X-Forwarded-For behind your own reverse proxy (TRUST_PROXY=1); otherwise
    // anyone could send a fake one to dodge the unlock rate limit.
    const forwarded =
      process.env.TRUST_PROXY === "1"
        ? (socket.handshake.headers["x-forwarded-for"] as string | undefined)?.split(",")[0]?.trim()
        : undefined;
    const clientKey = forwarded || socket.handshake.address;

    // Before a name is used: blocked words aren't allowed in names.
    socket.on("name:check", (input: { name?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      const name = cleanName(input?.name);
      if (!name) return reply({ ok: false, error: "Enter a name." });
      const blocked = findBlocked(name);
      if (blocked) return reply({ ok: false, error: `That name has a word that isn’t allowed (“${blocked}”). Pick another.` });
      reply({ ok: true, name });
    });

    /** Who owns the note, as this device sees it. */
    async function ownerFields(noteId: string, secret: unknown) {
      const owner = await noteOwner(noteId);
      return { owner: isNoteOwner(secret, owner.key), ownerId: owner.id, protectedNote: owner.locked };
    }

    /** The owner changed (protected, handed over, taken over, password removed): everyone re-checks. */
    async function announceOwner(noteId: string) {
      const owner = await noteOwner(noteId);
      io.to(roomName(noteId)).emit("note:owner", { noteId, ownerId: owner.id, protectedNote: owner.locked });
    }

    socket.on("note:join", async (input: { noteId?: unknown; token?: unknown; userId?: unknown; secret?: unknown }, ack: unknown) => {
      const reply = safeAck<JoinResult>(ack);
      const noteId = input?.noteId;
      if (!isValidNoteId(noteId)) return reply({ ok: false, error: "Invalid note id" });
      if (await isRemoved(noteId, input.userId)) {
        return reply({ ok: false, removed: true, error: "The site admin removed you from this note." });
      }
      // A new note can't be made at an address with a blocked word ("/bad-word"); existing ones still open.
      const blockedId = findBlocked(noteId.replace(/[-_]+/g, " "));
      if (blockedId && !(await adminNoteSummary(noteId))) {
        return reply({
          ok: false,
          unavailable: true,
          error: `This note address isn’t allowed (“${blockedId}”). Start a new note instead.`,
        });
      }
      try {
        // The owner (whoever protected it) opened it: remember when, so a long-gone owner can be replaced.
        await markOwnerSeen(noteId, input.secret).catch(() => {});
        const result = await openNote(noteId, input.token);
        if (result.status === "locked") {
          clearTimer(socket, noteId);
          socket.data.access.delete(noteId);
          socket.data.grants.delete(noteId);
          await socket.leave(roomName(noteId));
          return reply({ ok: true, status: "locked", change: await passwordChangeInfo(noteId).catch(() => null) });
        }
        await grantAccess(socket, noteId, result.issuedAt);
        reply({ ok: true, status: "open", note: result.note });
      } catch (error) {
        console.error("note:join failed", error);
        reply({ ok: false, error: "Failed to open note" });
      }
    });

    socket.on("note:unlock", async (input: { noteId?: unknown; password?: unknown }, ack: unknown) => {
      const reply = safeAck<UnlockResult>(ack);
      const noteId = input?.noteId;
      const password = validatePassword(input?.password);
      if (!isValidNoteId(noteId) || !password) {
        return reply({ ok: false, error: "That password doesn’t match." });
      }
      if (!allowUnlockAttempt(`${clientKey}:${noteId}`)) {
        return reply({ ok: false, error: "Too many attempts. Try again in a few minutes." });
      }
      try {
        const result = await unlockNote(noteId, password);
        if (!result) return reply({ ok: false, error: "That password doesn’t match." });
        await grantAccess(socket, noteId, result.issuedAt);
        reply({ ok: true, token: result.token, note: result.note });
      } catch (error) {
        console.error("note:unlock failed", error);
        reply({ ok: false, error: "Failed to unlock note" });
      }
    });

    socket.on("note:yupdate", async (input: YUpdateRequest, ack: unknown) => {
      const reply = safeAck<UpdateResult>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access", resync: true });
      const update = toBytes(input.update);
      if (!update) return reply({ ok: false, error: "Invalid change", resync: true });
      try {
        await applyNoteUpdate(input.noteId, update);
        socket.to(roomName(input.noteId)).emit("note:yupdate", {
          noteId: input.noteId,
          update,
        } satisfies YUpdatePayload);
        reply({ ok: true });
      } catch (error) {
        if (error instanceof NoteInputError) {
          return reply({ ok: false, error: error.message, resync: true });
        }
        console.error("note:yupdate failed", error);
        reply({ ok: false, error: "Failed to save note" });
      }
    });

    socket.on(
      "note:set-password",
      async (input: { noteId?: unknown; password?: unknown; relockMinutes?: unknown; secret?: unknown }, ack: unknown) => {
        const reply = safeAck<SetPasswordResult>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        const noteId = input.noteId;
        // password: string = set new, null = remove, missing = keep (only change the re-lock time).
        const keep = input.password === undefined;
        const clearing = input.password === null;
        const password = keep ? undefined : clearing ? null : validatePassword(input.password);
        if (!keep && !clearing && !password) {
          return reply({ ok: false, error: `Use 1–${NOTE_LIMITS.passwordMax} characters.` });
        }
        const relockMinutes = input.relockMinutes === undefined ? null : cleanRelockMinutes(input.relockMinutes);
        if (relockMinutes === undefined) {
          return reply({ ok: false, error: "Choose a time between 1 minute and 30 days." });
        }
        try {
          const me = presence.get(noteId)?.get(socket.id) ?? null;
          const result = await setNotePassword(noteId, password, relockMinutes, { secret: input.secret, by: me });
          // A new password: others must unlock (and opt in to notifications) again.
          if (result.passwordChanged) await clearSubscriptions(noteId, me?.id);
          const change = result.passwordChanged && !clearing ? await passwordChangeInfo(noteId) : null;
          // The person changing it stays in, with a fresh unlock.
          socket.data.grants.set(noteId, clearing ? null : result.issuedAt);
          await scheduleExpiry(socket, noteId);
          for (const other of await othersInRoom(noteId, socket)) {
            if (clearing) {
              clearTimer(other, noteId);
              other.data.grants.set(noteId, null);
            } else if (result.passwordChanged) {
              revoke(other, noteId, "password-set", change); // new password: everyone else unlocks again
            } else {
              await scheduleExpiry(other, noteId); // same password, new re-lock time
            }
          }
          socket.to(roomName(noteId)).emit("note:lock-state", {
            noteId,
            locked: !clearing,
            relockMinutes: clearing ? null : relockMinutes,
          } satisfies LockStateEvent);
          reply({ ok: true, token: clearing ? "" : result.token, ...(result.recoveryCode ? { recoveryCode: result.recoveryCode } : {}) });
          if (result.passwordChanged) await announceOwner(noteId);
        } catch (error) {
          if (error instanceof PasswordOwnerError) return reply({ ok: false, error: error.message, notOwner: true });
          if (error instanceof NoteInputError) return reply({ ok: false, error: error.message });
          console.error("note:set-password failed", error);
          reply({ ok: false, error: "Failed to update password" });
        }
      },
    );

    // Can this device change the password? (Only whoever set it.)
    socket.on("note:password-owner", async (input: { noteId?: unknown; secret?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      try {
        reply({ ok: true, ...(await passwordOwnership(input.noteId, input.secret)) });
      } catch {
        reply({ ok: false, error: "Couldn’t check" });
      }
    });

    // The owner makes a fresh recovery code (the old one stops working).
    socket.on("note:new-recovery-code", async (input: { noteId?: unknown; secret?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      try {
        reply({ ok: true, recoveryCode: await newNoteRecoveryCode(input.noteId, input.secret) });
      } catch (error) {
        if (error instanceof PasswordOwnerError || error instanceof NoteInputError) return reply({ ok: false, error: error.message });
        console.error("note:new-recovery-code failed", error);
        reply({ ok: false, error: "Couldn’t make a new code." });
      }
    });

    // "Forgot password?": a new password with the recovery code, or from the device that set it.
    socket.on(
      "note:recover",
      async (input: { noteId?: unknown; code?: unknown; secret?: unknown; password?: unknown; userId?: unknown; user?: unknown }, ack: unknown) => {
        const reply = safeAck<RecoverResult>(ack);
        const by = cleanUser(input?.user);
        const noteId = input?.noteId;
        const password = validatePassword(input?.password);
        if (!isValidNoteId(noteId)) return reply({ ok: false, error: "Invalid note" });
        if (!password) return reply({ ok: false, error: `Choose a new password (1–${NOTE_LIMITS.passwordMax} characters).` });
        if (!allowUnlockAttempt(`${clientKey}:${noteId}`)) {
          return reply({ ok: false, error: "Too many attempts. Try again in a few minutes." });
        }
        if (await isRemoved(noteId, input.userId)) return reply({ ok: false, error: "The site admin removed you from this note." });
        try {
          const result = await recoverNote(noteId, { code: input.code, secret: input.secret }, password, by ? shownUser(by) : null);
          if (!result) {
            return reply({
              ok: false,
              error: input.code
                ? "That recovery code doesn’t match."
                : "This device didn’t set the password. Use the recovery code, or ask the site admin.",
            });
          }
          await grantAccess(socket, noteId, result.issuedAt);
          // The owner keeps their notifications (and is told below); everyone else opts in again.
          await clearSubscriptions(noteId, [typeof input.userId === "string" ? input.userId : null, result.ownerId]);
          const change = await passwordChangeInfo(noteId);
          for (const other of await othersInRoom(noteId, socket)) revoke(other, noteId, "password-set", change);
          reply({
            ok: true,
            token: result.token,
            note: result.note,
            byOwner: result.byOwner || Boolean(result.tookOver),
            ...(result.tookOver ? { tookOver: true } : {}),
            ...(result.recoveryCode ? { recoveryCode: result.recoveryCode } : {}),
          });
          if (result.tookOver) await announceOwner(noteId);
          if (!result.byOwner && result.ownerId) {
            const base = (process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");
            void sendPush(
              noteId,
              new Set(),
              {
                title: `Password reset · ${await noteLabel(noteId)}`,
                body: result.tookOver
                  ? `${change?.by ?? "Someone"} used the recovery code and is now the owner (you hadn’t opened it in ${OWNER_IDLE_DAYS} days)`
                  : `${change?.by ?? "Someone"} reset the password with the recovery code`,
                tag: `lock:${noteId}`,
                url: `${base}/${noteId}`,
                topic: `lock-${noteId}`.slice(0, 32),
              },
              new Set([result.ownerId]),
            ).catch(() => {});
          }
        } catch (error) {
          console.error("note:recover failed", error);
          reply({ ok: false, error: "Couldn’t reset the password. Try again." });
        }
      },
    );

    // The owner hands the note over to someone else who has opened its chat.
    socket.on("note:transfer-owner", async (input: { noteId?: unknown; secret?: unknown; to?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      const noteId = input.noteId;
      const to = cleanUser(input.to);
      if (!to) return reply({ ok: false, error: "Choose someone." });
      try {
        const key = await personKey(noteId, to.id);
        if (!key) return reply({ ok: false, error: `${to.name} needs to open the chat here first.` });
        await transferNoteOwner(noteId, { key, id: to.id, name: to.name }, { secret: input.secret });
        reply({ ok: true });
        await announceOwner(noteId);
      } catch (error) {
        if (error instanceof PasswordOwnerError) return reply({ ok: false, error: "Only the note’s owner can hand it over." });
        if (error instanceof NoteInputError) return reply({ ok: false, error: error.message });
        console.error("note:transfer-owner failed", error);
        reply({ ok: false, error: "Couldn’t hand it over. Try again." });
      }
    });

    // ---- media manager ----
    socket.on("note:files", async (input: { noteId?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      try {
        reply({ ok: true, ...(await listFiles(input.noteId)) });
      } catch (error) {
        console.error("note:files failed", error);
        reply({ ok: false, error: "Couldn’t load files" });
      }
    });

    socket.on(
      "note:file-delete",
      async (input: { noteId?: unknown; fileId?: unknown; secret?: unknown }, ack: unknown) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        if (!isValidFileId(input.fileId)) return reply({ ok: false, error: "File not found" });
        try {
          await deleteFile(input.noteId, input.fileId, { secret: input.secret, by: presence.get(input.noteId)?.get(socket.id) ?? null });
          reply({ ok: true });
        } catch (error) {
          if (!(error instanceof FileError)) console.error("note:file-delete failed", error);
          reply({ ok: false, error: error instanceof FileError ? error.message : "Couldn’t delete file" });
        }
      },
    );

    socket.on(
      "note:file-rename",
      async (input: { noteId?: unknown; fileId?: unknown; name?: unknown; secret?: unknown }, ack: unknown) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        if (!isValidFileId(input.fileId) || typeof input.name !== "string" || !input.name.trim()) {
          return reply({ ok: false, error: "Invalid name" });
        }
        const blockedName = findBlocked(input.name);
        if (blockedName) return reply({ ok: false, error: blockedMessage(blockedName) });
        try {
          const file = await renameFile(input.noteId, input.fileId, input.name, input.secret);
          reply({ ok: true, file });
        } catch (error) {
          if (!(error instanceof FileError)) console.error("note:file-rename failed", error);
          reply({ ok: false, error: error instanceof FileError ? error.message : "Couldn’t rename file" });
        }
      },
    );

    // ---- chat, presence, typing ----
    socket.on("note:presence", async (input: { noteId?: unknown; user?: unknown }) => {
      if (!hasAccess(socket, input?.noteId)) return;
      const noteId = input.noteId;
      const user = cleanUser(input.user);
      if (!user) return;
      if (await isRemoved(noteId, user.id)) return kickSocket(socket, noteId);
      setPresence(socket.id, noteId, shownUser(user));
    });

    socket.on("note:chat-history", async (input: { noteId?: unknown; userId?: unknown; secret?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      const noteId = input.noteId;
      try {
        // Prove who you are (your id is tied to your device the first time): needed for groups.
        let viewer: { id: string; firstSeen: string } | null = null;
        let idTaken = false;
        if (typeof input.userId === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(input.userId)) {
          const bound = await bindPerson(noteId, input.userId, input.secret);
          if (bound) {
            viewer = { id: input.userId, firstSeen: bound.firstSeen };
            socket.data.chatIds.set(noteId, input.userId);
          } else idTaken = true;
        }
        const canSee = await visibilityFor(noteId, viewer);
        reply({
          ok: true,
          messages: await visibleMessages(noteId, canSee),
          groups: await groupsFor(noteId, viewer?.id ?? null),
          settings: await chatSettings(noteId),
          ...(await ownerFields(noteId, input.secret)),
          ...(idTaken ? { idTaken: true } : {}),
        });
      } catch (error) {
        console.error("note:chat-history failed", error);
        reply({ ok: false, error: "Couldn’t load messages" });
      }
    });

    socket.on(
      "note:chat-send",
      async (
        input: {
          noteId?: unknown;
          user?: unknown;
          text?: unknown;
          attachments?: unknown;
          mentions?: unknown;
          replyTo?: unknown;
          secret?: unknown;
          gif?: unknown;
          groupId?: unknown;
        },
        ack: unknown,
      ) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        const author = cleanUser(input.user);
        if (!author) return reply({ ok: false, error: "Set your name first" });
        // A group message: only its members, as the person they proved to be.
        let groupMembers: Set<string> | null = null;
        const groupId = typeof input.groupId === "string" && input.groupId ? input.groupId : null;
        if (groupId) {
          groupMembers = await groupMemberIds(input.noteId, groupId);
          if (!groupMembers) return reply({ ok: false, error: "That group no longer exists." });
          if (socket.data.chatIds.get(input.noteId) !== author.id || !groupMembers.has(author.id)) {
            return reply({ ok: false, error: "You’re not in that group." });
          }
        }
        if (await isRemoved(input.noteId, author.id)) {
          kickSocket(socket, input.noteId);
          return reply({ ok: false, error: "The site admin removed you from this note." });
        }
        if (!allowSend(socket.id)) return reply({ ok: false, error: "You’re sending messages too fast" });
        // Blocked words (admin list): not in messages, and not in the name people see.
        const blockedText = typeof input.text === "string" ? findBlocked(input.text) : null;
        if (blockedText) return reply({ ok: false, error: blockedMessage(blockedText) });
        const blockedAuthor = findBlocked(author.name);
        if (blockedAuthor) {
          return reply({ ok: false, error: `Your name has a word that isn’t allowed (“${blockedAuthor}”). Change your name to chat.` });
        }

        // Attachments must be files already in this note's Files.
        let attachments: ChatAttachment[] = [];
        if (input.attachments !== undefined) {
          const ids = input.attachments;
          if (!Array.isArray(ids) || ids.length > CHAT_LIMITS.attachmentsMax || !ids.every(isValidFileId)) {
            return reply({ ok: false, error: "Invalid attachments" });
          }
          const { files } = await listFiles(input.noteId);
          const byId = new Map(files.map((file) => [file.id, file]));
          if (!ids.every((id) => byId.has(id))) return reply({ ok: false, error: "A file is no longer available" });
          attachments = [...new Set(ids)].map((id) => {
            const file = byId.get(id)!;
            return { id: file.id, name: file.name, kind: file.kind, size: file.size, mime: file.mime };
          });
        }

        try {
          const message = await addMessage(
            input.noteId,
            author,
            input.text ?? "",
            attachments,
            input.mentions,
            input.replyTo,
            input.secret,
            input.gif === undefined ? null : cleanGif(input.gif),
            groupId,
          );
          await emitChat(input.noteId, "note:chat-message", { noteId: input.noteId, message } satisfies { noteId: string; message: ChatMessage }, message.groupId);
          reply({ ok: true, message });
          // Never the text — only who sent something. People who were @mentioned are told so.
          // In a group, only its members hear about it.
          const fileCount = attachments.length;
          const inGroup = (ids: Set<string>) => (groupMembers ? new Set([...ids].filter((id) => groupMembers!.has(id))) : ids);
          const mentioned = inGroup(new Set((message.mentions ?? []).map((user) => user.id)));
          if (mentioned.size) {
            void notifyNote(input.noteId, author.id, "chat", `${author.name} mentioned you`, { only: mentioned, messageId: message.id, reason: "mention" });
          }
          // Whoever was replied to hears "replied to you" (unless they were @mentioned already).
          const repliedTo = message.replyTo?.author.id;
          if (repliedTo && repliedTo !== author.id && !mentioned.has(repliedTo) && (!groupMembers || groupMembers.has(repliedTo))) {
            void notifyNote(input.noteId, author.id, "chat", `${author.name} replied to you`, { only: new Set([repliedTo]), messageId: message.id, reason: "mention" });
            mentioned.add(repliedTo);
          }
          // @everyone: everybody else in the note hears "mentioned everyone".
          if (message.mentionsAll) {
            void notifyNote(input.noteId, author.id, "chat", `${author.name} mentioned everyone`, { skip: mentioned, messageId: message.id, reason: "mention", ...(groupMembers ? { only: groupMembers } : {}) });
            return;
          }
          void notifyNote(
            input.noteId,
            author.id,
            "chat",
            message.gif && !message.text
              ? `${author.name} sent a GIF`
              : fileCount === 1 && attachments[0].kind === "audio" && /^voice-\d+m\d+s-/.test(attachments[0].name)
              ? `${author.name} sent a voice message`
              : fileCount
              ? `${author.name} sent ${fileCount === 1 ? "a file" : `${fileCount} files`}`
              : `${author.name} sent a message`,
            { skip: mentioned, messageId: message.id, reason: "message", ...(groupMembers ? { only: groupMembers } : {}) },
          );
        } catch (error) {
          if (error instanceof ChatError) return reply({ ok: false, error: error.message });
          console.error("note:chat-send failed", error);
          reply({ ok: false, error: "Couldn’t send message" });
        }
      },
    );

    socket.on(
      "note:chat-react",
      async (input: { noteId?: unknown; messageId?: unknown; emoji?: unknown; user?: unknown }, ack: unknown) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        const user = cleanUser(input.user);
        if (!user) return reply({ ok: false, error: "Set your name first" });
        if (!allowReact(socket.id)) return reply({ ok: false, error: "Slow down a little" });
        try {
          if (!(await canUseMessage(socket, input.noteId, input.messageId))) return reply({ ok: false, error: "That message is no longer available" });
          const message = await toggleReaction(input.noteId, input.messageId, input.emoji, user);
          await emitChat(input.noteId, "note:chat-update", { noteId: input.noteId, message }, message.groupId);
          reply({ ok: true, message });
        } catch (error) {
          if (error instanceof ChatError) return reply({ ok: false, error: error.message });
          console.error("note:chat-react failed", error);
          reply({ ok: false, error: "Couldn’t react" });
        }
      },
    );

    socket.on(
      "note:chat-edit",
      async (
        input: { noteId?: unknown; messageId?: unknown; secret?: unknown; text?: unknown; mentions?: unknown },
        ack: unknown,
      ) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        if (!allowSend(socket.id)) return reply({ ok: false, error: "You’re sending messages too fast" });
        try {
          const blockedEdit = typeof input.text === "string" ? findBlocked(input.text) : null;
          if (blockedEdit) return reply({ ok: false, error: blockedMessage(blockedEdit) });
          if (!(await canUseMessage(socket, input.noteId, input.messageId))) return reply({ ok: false, error: "That message is no longer available" });
          const changed = await editMessage(input.noteId, input.messageId, input.secret, input.text, input.mentions);
          for (const message of changed) await emitChat(input.noteId, "note:chat-update", { noteId: input.noteId, message }, message.groupId);
          reply({ ok: true, message: changed[0] });
        } catch (error) {
          if (error instanceof ChatError) return reply({ ok: false, error: error.message });
          console.error("note:chat-edit failed", error);
          reply({ ok: false, error: "Couldn’t edit the message" });
        }
      },
    );

    socket.on(
      "note:chat-delete",
      async (input: { noteId?: unknown; messageId?: unknown; secret?: unknown }, ack: unknown) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        if (!allowSend(socket.id)) return reply({ ok: false, error: "Slow down a little" });
        try {
          if (!(await canUseMessage(socket, input.noteId, input.messageId))) return reply({ ok: false, error: "That message is no longer available" });
          const changed = await deleteForEveryone(input.noteId, input.messageId, input.secret);
          for (const message of changed) await emitChat(input.noteId, "note:chat-update", { noteId: input.noteId, message }, message.groupId);
          reply({ ok: true, message: changed[0] });
        } catch (error) {
          if (error instanceof ChatError) return reply({ ok: false, error: error.message });
          console.error("note:chat-delete failed", error);
          reply({ ok: false, error: "Couldn’t delete the message" });
        }
      },
    );

    socket.on("note:typing", async (input: { noteId?: unknown; user?: unknown; groupId?: unknown }) => {
      if (!hasAccess(socket, input?.noteId)) return;
      const user = cleanUser(input.user);
      if (!user) return;
      const groupId = typeof input.groupId === "string" && input.groupId ? input.groupId : undefined;
      if (!groupId) {
        socket.to(roomName(input.noteId)).emit("note:typing", { noteId: input.noteId, user: shownUser(user) } satisfies TypingEvent);
        return;
      }
      if (socket.data.chatIds.get(input.noteId) !== user.id) return;
      await emitChat(input.noteId, "note:typing", { noteId: input.noteId, user: shownUser(user), groupId } satisfies TypingEvent, groupId, socket.id);
    });

    // ---- chat settings (the note's owner) ----
    socket.on("note:chat-settings", async (input: { noteId?: unknown; secret?: unknown; settings?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      const noteId = input.noteId;
      const raw = input.settings as { historyForNewcomers?: unknown } | undefined;
      if (typeof raw?.historyForNewcomers !== "boolean") return reply({ ok: false, error: "Invalid settings" });
      const owner = await noteOwner(noteId);
      if (!isNoteOwner(input.secret, owner.key)) {
        return reply({ ok: false, error: owner.locked ? "Only the note’s owner can change chat settings." : NO_OWNER_YET });
      }
      const settings = await setChatSettings(noteId, { historyForNewcomers: raw.historyForNewcomers });
      io.to(roomName(noteId)).emit("note:chat-settings", { noteId, settings });
      reply({ ok: true, settings });
    });

    // ---- private groups ----
    async function groupAction(
      input: { noteId?: unknown },
      ack: unknown,
      run: (noteId: string, me: string) => Promise<{ affected: string[]; deletedGroup?: string }>,
    ) {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      const noteId = input.noteId;
      const me = socket.data.chatIds.get(noteId);
      if (!me) return reply({ ok: false, error: "Open the chat first." });
      try {
        const result = await run(noteId, me);
        await refreshGroups(noteId, result.affected, result.deletedGroup);
        reply({ ok: true });
      } catch (error) {
        if (error instanceof ChatMetaError) return reply({ ok: false, error: error.message });
        console.error("group action failed", error);
        reply({ ok: false, error: "Something went wrong. Try again." });
      }
    }

    socket.on(
      "note:group-create",
      (input: { noteId?: unknown; name?: unknown; members?: unknown; historyForNew?: unknown; user?: unknown; secret?: unknown }, ack: unknown) =>
        groupAction(input, ack, async (noteId, me) => {
          const user = cleanUser(input.user);
          if (!user || user.id !== me) throw new ChatMetaError("Set your name in Chat first.");
          // Only the note's owner (whoever protected it with a password) makes private groups.
          const owner = await noteOwner(noteId);
          if (!isNoteOwner(input.secret, owner.key)) {
            throw new ChatMetaError(owner.locked ? "Only the note’s owner can make private groups." : NO_OWNER_YET);
          }
          const blocked = typeof input.name === "string" ? findBlocked(input.name) : null;
          if (blocked) throw new ChatMetaError(blockedMessage(blocked));
          const result = await createGroup(noteId, { name: input.name, members: input.members, historyForNew: input.historyForNew }, shownUser(user), input.secret);
          return { affected: result.affected };
        }),
    );

    socket.on(
      "note:group-update",
      (input: { noteId?: unknown; groupId?: unknown; name?: unknown; members?: unknown; historyForNew?: unknown; secret?: unknown }, ack: unknown) =>
        groupAction(input, ack, async (noteId) => {
          const blocked = typeof input.name === "string" ? findBlocked(input.name) : null;
          if (blocked) throw new ChatMetaError(blockedMessage(blocked));
          const result = await updateGroup(noteId, input.groupId, { name: input.name, members: input.members, historyForNew: input.historyForNew }, input.secret);
          return { affected: result.affected };
        }),
    );

    socket.on("note:group-leave", (input: { noteId?: unknown; groupId?: unknown }, ack: unknown) =>
      groupAction(input, ack, async (noteId, me) => leaveGroup(noteId, input.groupId, me)),
    );

    socket.on("note:group-delete", (input: { noteId?: unknown; groupId?: unknown; secret?: unknown }, ack: unknown) =>
      groupAction(input, ack, async (noteId) => {
        const result = await deleteGroup(noteId, input.groupId, input.secret);
        await removeGroupMessages(noteId, result.id);
        return { affected: result.affected, deletedGroup: result.id };
      }),
    );

    socket.on("note:looking", (input: { noteId?: unknown; looking?: unknown; view?: unknown }) => {
      if (!hasAccess(socket, input?.noteId)) return;
      const view = input.view === "chat" || input.view === "files" || input.view === "document" ? input.view : "document";
      if (input.looking === true) socket.data.looking.set(input.noteId, view);
      else socket.data.looking.delete(input.noteId);
    });

    socket.on("push:key", async (_input: unknown, ack: unknown) => {
      const reply = safeAck<object>(ack);
      try {
        reply({ ok: true, key: await pushPublicKey() });
      } catch (error) {
        console.error("push:key failed", error);
        reply({ ok: false, error: "Push isn’t available" });
      }
    });

    socket.on(
      "note:push-subscribe",
      async (input: { noteId?: unknown; userId?: unknown; subscription?: unknown; prefs?: unknown }, ack: unknown) => {
        const reply = safeAck<object>(ack);
        if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
        const subscription = cleanSubscription(input.subscription);
        const userId = input.userId;
        if (!subscription || typeof userId !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(userId)) {
          return reply({ ok: false, error: "Invalid subscription" });
        }
        try {
          await addSubscription(input.noteId, userId, subscription, cleanNotifyPrefs(input.prefs));
          reply({ ok: true });
          broadcastPresence(input.noteId); // "Notified" shows next to their name for others
        } catch (error) {
          console.error("note:push-subscribe failed", error);
          reply({ ok: false, error: "Couldn’t turn on notifications" });
        }
      },
    );

    // "Send test notification": a real push to this person's devices in a few seconds,
    // so they can switch away and check that notifications actually arrive.
    const lastTest = { at: 0 };
    socket.on("push:test", async (input: { noteId?: unknown; userId?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      const userId = input.userId;
      if (typeof userId !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(userId)) return reply({ ok: false, error: "Invalid user" });
      if (Date.now() - lastTest.at < 15_000) return reply({ ok: false, error: "Wait a few seconds before sending another test." });
      lastTest.at = Date.now();
      const noteId = input.noteId;
      const devices = await countSubscriptions(noteId, userId);
      reply({ ok: true, devices });
      if (!devices) return;
      setTimeout(() => {
        const base = (process.env.PUBLIC_URL ?? "").replace(/\/+$/, "");
        void sendPush(
          noteId,
          new Set(),
          {
            title: "ShareAnything test",
            body: "Notifications work on this device 🎉",
            tag: `test:${noteId}`,
            url: `${base}/${noteId}#chat`,
            topic: `test-${noteId}`.slice(0, 32),
          },
          new Set([userId]),
        );
      }, 3000);
    });

    // "Check notifications": does the server have this device, and how did its last push go?
    socket.on("push:status", async (input: { noteId?: unknown; userId?: unknown; endpoint?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!hasAccess(socket, input?.noteId)) return reply({ ok: false, error: "No access" });
      const { userId, endpoint } = input;
      if (typeof userId !== "string" || typeof endpoint !== "string" || endpoint.length > 1024) {
        return reply({ ok: false, error: "Invalid request" });
      }
      try {
        reply({ ok: true, ...(await subscriptionStatus(input.noteId, userId, endpoint)) });
      } catch {
        reply({ ok: false, error: "Couldn’t check" });
      }
    });

    socket.on("note:push-unsubscribe", async (input: { noteId?: unknown; endpoint?: unknown }, ack: unknown) => {
      const reply = safeAck<object>(ack);
      if (!isValidNoteId(input?.noteId) || typeof input.endpoint !== "string") return reply({ ok: false });
      try {
        await removeSubscription(input.noteId, input.endpoint);
        reply({ ok: true });
      } catch {
        reply({ ok: false });
      }
    });

    socket.on("note:leave", async (noteId: unknown) => {
      if (!isValidNoteId(noteId)) return;
      clearTimer(socket, noteId);
      socket.data.access.delete(noteId);
      socket.data.grants.delete(noteId);
      socket.data.looking.delete(noteId);
      await socket.leave(roomName(noteId));
      setPresence(socket.id, noteId, null);
    });

    socket.on("disconnect", () => {
      sendLog.delete(socket.id);
      reactLog.delete(socket.id);
      for (const timer of socket.data.timers.values()) clearTimeout(timer);
      socket.data.timers.clear();
      for (const [noteId, entries] of presence) {
        if (entries.has(socket.id)) setPresence(socket.id, noteId, null);
      }
    });
  });

  // Uploads arrive over HTTP; tell everyone viewing the note.
  fileEvents.on("event", (event: FileEvent) => {
    io.to(roomName(event.noteId)).emit("note:file-event", event);
    // Files sent in chat are announced by the chat message instead.
    if (event.type === "added" && !event.viaChat) {
      void notifyNote(event.noteId, event.uploaderId, "files", `${event.file.uploadedBy ?? "Someone"} shared a file`, { reason: "file" });
    }
    // Removals made by someone in the note (not the site admin).
    if (event.type === "removed" && event.actorId) {
      void notifyNote(event.noteId, event.actorId, "files", `${event.removedBy ?? "Someone"} removed a file`, { reason: "file" });
    }
  });

  // What the admin panel can do to live connections.
  setAdminSocketHooks({
    onlineCount: () => io.engine.clientsCount,
    openNotes: () => new Map([...presence.keys()].map((noteId) => [noteId, presenceList(noteId).length])),
    noteDeleted: (noteId) => {
      io.to(roomName(noteId)).emit("note:deleted", { noteId });
      io.in(roomName(noteId)).socketsLeave(roomName(noteId));
      presence.delete(noteId);
    },
    messagesChanged: (noteId, messages) => {
      for (const message of messages) void emitChat(noteId, "note:chat-update", { noteId, message }, message.groupId);
    },
    people: async (noteId) => {
      const here = presenceList(noteId);
      const away = await awayList(noteId, new Set(here.map((u) => u.id))).catch(() => [] as AwayUser[]);
      return { here, away };
    },
    removeUser: async (noteId, user) => {
      await addRemoved(noteId, user);
      await Promise.all([kickUser(noteId, user.id), removeUserSubscriptions(noteId, user.id)]);
      broadcastPresence(noteId);
    },
    chatCleared: (noteId) => {
      io.to(roomName(noteId)).emit("note:chat-cleared", { noteId });
    },
    passwordRemoved: (noteId) => {
      io.to(roomName(noteId)).emit("note:lock-state", { noteId, locked: false, relockMinutes: null } satisfies LockStateEvent);
      io.to(roomName(noteId)).emit("note:owner", { noteId, ownerId: null, protectedNote: false });
    },
    ownerChanged: (noteId) => {
      void noteOwner(noteId).then((owner) =>
        io.to(roomName(noteId)).emit("note:owner", { noteId, ownerId: owner.id, protectedNote: owner.locked }),
      );
    },
  });

  return io;
}
