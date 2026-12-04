"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_CHAT_SETTINGS, type AwayUser, type ChatGroup, type ChatMessage, type ChatSettings, type ChatUser, type PresenceList, type TypingEvent } from "@/lib/chat";
import type { ChatGif } from "@/lib/gifs";
import type { Identity } from "@/lib/identity";
import { getSocket } from "@/lib/socket";

const TYPING_SHOW_MS = 4000;
const TYPING_SEND_EVERY_MS = 2000;

type Ack = { ok: true } | { ok: false; error: string };

/**
 * Chat messages, who's online and who's typing for one note.
 * `onMessage` fires for every new message from someone else (for notifications/unread).
 */
export function useNoteChat(options: {
  noteId: string;
  enabled: boolean;
  connected: boolean;
  identity: Identity | null;
  onMessage?: (message: ChatMessage) => void;
}) {
  const { noteId, enabled, connected, identity, onMessage } = options;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [online, setOnline] = useState<ChatUser[]>([]);
  /** People who were here recently but aren't now (with last seen, and whether they get notifications). */
  const [away, setAway] = useState<AwayUser[]>([]);
  const [typing, setTyping] = useState<Array<{ user: ChatUser; until: number; groupId: string | null }>>([]);
  /** Private groups you're in, and the chat you're looking at (null = everyone in the note). */
  const [groups, setGroups] = useState<ChatGroup[]>([]);
  const [channel, setChannelState] = useState<string | null>(null);
  const channelRef = useRef<string | null>(null);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [settings, setSettings] = useState<ChatSettings>(DEFAULT_CHAT_SETTINGS);
  /** You're the note's owner (whoever protected it with a password): chat settings, groups, hand-over. */
  const [isOwner, setIsOwner] = useState(false);
  /** Who owns it (null: nobody yet, because it has no password). */
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [protectedNote, setProtectedNote] = useState(false);
  /** Your id is already used by another device in this note: groups aren't available here. */
  const [idTaken, setIdTaken] = useState(false);
  const [historyTick, setHistoryTick] = useState(0);

  const setChannel = useCallback((next: string | null) => {
    channelRef.current = next;
    setChannelState(next);
    setUnread((current) => {
      const key = next ?? "";
      if (!current[key]) return current;
      const copy = { ...current };
      delete copy[key];
      return copy;
    });
  }, []);

  const identityRef = useRef(identity);
  const onMessageRef = useRef(onMessage);
  const lastTypingSent = useRef(0);
  useEffect(() => {
    identityRef.current = identity;
    onMessageRef.current = onMessage;
  }, [identity, onMessage]);

  // Announce ourselves (again whenever our name/colour changes).
  const announce = useCallback(() => {
    const me = identityRef.current;
    if (!me) return;
    getSocket().emit("note:presence", { noteId, user: { id: me.id, name: me.name, color: me.color } });
  }, [noteId]);

  useEffect(() => {
    if (enabled && connected) announce();
  }, [enabled, connected, announce, identity?.name, identity?.color]);

  useEffect(() => {
    if (!enabled || !connected) return;
    const socket = getSocket();
    let cancelled = false;

    // Your id + device key: proves who you are, so you get your private groups.
    const me = identityRef.current;
    socket.emit(
      "note:chat-history",
      { noteId, ...(me ? { userId: me.id, secret: me.secret } : {}) },
      (
        result:
          | {
              ok: true;
              messages: ChatMessage[];
              groups?: ChatGroup[];
              settings?: ChatSettings;
              owner?: boolean;
              ownerId?: string | null;
              protectedNote?: boolean;
              idTaken?: boolean;
            }
          | { ok: false },
      ) => {
        if (cancelled || !result.ok) return;
        setMessages(result.messages);
        setGroups(result.groups ?? []);
        setSettings(result.settings ?? DEFAULT_CHAT_SETTINGS);
        setIsOwner(Boolean(result.owner));
        setOwnerId(result.ownerId ?? null);
        setProtectedNote(Boolean(result.protectedNote));
        setIdTaken(Boolean(result.idTaken));
        const ids = new Set((result.groups ?? []).map((g) => g.id));
        if (channelRef.current && !ids.has(channelRef.current)) {
          channelRef.current = null;
          setChannelState(null);
        }
        setLoaded(true);
      },
    );

    function onChatMessage(payload: { noteId: string; message: ChatMessage }) {
      if (payload.noteId !== noteId) return;
      setMessages((current) =>
        current.some((m) => m.id === payload.message.id) ? current : [...current, payload.message],
      );
      // A message ends that person's "typing…".
      setTyping((current) => current.filter((t) => t.user.id !== payload.message.author.id));
      const mine = payload.message.author.id === identityRef.current?.id;
      const where = payload.message.groupId ?? "";
      if (!mine && where !== (channelRef.current ?? "")) {
        setUnread((current) => ({ ...current, [where]: (current[where] ?? 0) + 1 }));
      }
      if (!mine) onMessageRef.current?.(payload.message);
    }

    /** Your groups changed (made, renamed, people added/removed, deleted). */
    function onGroups(payload: { noteId: string; groups: ChatGroup[]; deletedGroup?: string }) {
      if (payload.noteId !== noteId) return;
      const ids = new Set(payload.groups.map((g) => g.id));
      setGroups((before) => {
        // Added to a group: load its messages.
        if (payload.groups.some((g) => !before.some((b) => b.id === g.id))) setHistoryTick((n) => n + 1);
        return payload.groups;
      });
      // Left, removed or deleted: its messages go away here too.
      setMessages((current) => current.filter((m) => !m.groupId || ids.has(m.groupId)));
      if (channelRef.current && !ids.has(channelRef.current)) {
        channelRef.current = null;
        setChannelState(null);
      }
    }

    function onSettings(payload: { noteId: string; settings: ChatSettings }) {
      if (payload.noteId === noteId) setSettings(payload.settings);
    }

    /** The owner changed (note protected, handed over, password removed): ask again who we are. */
    function onOwner(payload: { noteId: string; ownerId: string | null; protectedNote: boolean }) {
      if (payload.noteId !== noteId) return;
      setOwnerId(payload.ownerId);
      setProtectedNote(payload.protectedNote);
      setHistoryTick((n) => n + 1);
    }

    /** A message changed (e.g. someone reacted): swap in the new version. */
    function onChatUpdate(payload: { noteId: string; message: ChatMessage }) {
      if (payload.noteId !== noteId) return;
      setMessages((current) => current.map((m) => (m.id === payload.message.id ? payload.message : m)));
    }

    /** The admin cleared this note's chat. */
    function onChatCleared(payload: { noteId: string }) {
      if (payload.noteId !== noteId) return;
      setMessages([]);
      setTyping([]);
    }

    function onPresence(payload: PresenceList) {
      if (payload.noteId !== noteId) return;
      setOnline(payload.users);
      setAway(payload.away ?? []);
    }

    function onTyping(payload: TypingEvent) {
      if (payload.noteId !== noteId || payload.user.id === identityRef.current?.id) return;
      const until = Date.now() + TYPING_SHOW_MS;
      const groupId = payload.groupId ?? null;
      setTyping((current) => [...current.filter((t) => t.user.id !== payload.user.id), { user: payload.user, until, groupId }]);
    }

    socket.on("note:chat-message", onChatMessage);
    socket.on("note:chat-update", onChatUpdate);
    socket.on("note:chat-cleared", onChatCleared);
    socket.on("note:presence", onPresence);
    socket.on("note:typing", onTyping);
    socket.on("note:chat-groups", onGroups);
    socket.on("note:chat-settings", onSettings);
    socket.on("note:owner", onOwner);
    return () => {
      cancelled = true;
      socket.off("note:chat-message", onChatMessage);
      socket.off("note:chat-update", onChatUpdate);
      socket.off("note:chat-cleared", onChatCleared);
      socket.off("note:presence", onPresence);
      socket.off("note:typing", onTyping);
      socket.off("note:chat-groups", onGroups);
      socket.off("note:chat-settings", onSettings);
      socket.off("note:owner", onOwner);
    };
  }, [noteId, enabled, connected, identity?.id, historyTick]);

  // Expire "is typing" entries.
  useEffect(() => {
    if (!typing.length) return;
    const next = Math.min(...typing.map((t) => t.until)) - Date.now();
    const timer = window.setTimeout(() => {
      setTyping((current) => current.filter((t) => t.until > Date.now()));
    }, Math.max(50, next));
    return () => window.clearTimeout(timer);
  }, [typing]);

  const send = useCallback(
    (text: string, attachmentIds: string[] = [], mentions: ChatUser[] = [], replyTo?: string, gif?: ChatGif) =>
      new Promise<string | null>((resolve) => {
        const me = identityRef.current;
        if (!me) return resolve("Not ready yet");
        getSocket().emit(
          "note:chat-send",
          {
            noteId,
            user: { id: me.id, name: me.name, color: me.color },
            text,
            ...(attachmentIds.length ? { attachments: attachmentIds } : {}),
            ...(mentions.length ? { mentions } : {}),
            ...(replyTo ? { replyTo } : {}),
            ...(gif ? { gif } : {}),
            // Proves later that this is your message (for editing / deleting it).
            ...(me.secret ? { secret: me.secret } : {}),
            ...(channelRef.current ? { groupId: channelRef.current } : {}),
          },
          (result: Ack & { message?: ChatMessage }) => {
            if (!result.ok) return resolve(result.error);
            const message = result.message;
            if (message) {
              setMessages((current) => (current.some((m) => m.id === message.id) ? current : [...current, message]));
            }
            lastTypingSent.current = 0;
            resolve(null);
          },
        );
      }),
    [noteId],
  );

  /** Adds your emoji reaction to a message, or takes it back if it's already yours. */
  const react = useCallback(
    (messageId: string, emoji: string) =>
      new Promise<string | null>((resolve) => {
        const me = identityRef.current;
        if (!me) return resolve("Not ready yet");
        getSocket().emit(
          "note:chat-react",
          { noteId, messageId, emoji, user: { id: me.id, name: me.name, color: me.color } },
          (result: Ack & { message?: ChatMessage }) => {
            if (!result.ok) return resolve(result.error);
            const message = result.message;
            if (message) setMessages((current) => current.map((m) => (m.id === message.id ? message : m)));
            resolve(null);
          },
        );
      }),
    [noteId],
  );

  /** Edit (text) or delete-for-everyone one of your own messages. */
  const change = useCallback(
    (event: "note:chat-edit" | "note:chat-delete", payload: Record<string, unknown>) =>
      new Promise<string | null>((resolve) => {
        const me = identityRef.current;
        if (!me?.secret) return resolve("Not ready yet");
        getSocket().emit(event, { noteId, secret: me.secret, ...payload }, (result: Ack & { message?: ChatMessage }) => {
          if (!result.ok) return resolve(result.error);
          const message = result.message;
          if (message) setMessages((current) => current.map((m) => (m.id === message.id ? message : m)));
          resolve(null);
        });
      }),
    [noteId],
  );

  const editMessage = useCallback(
    (messageId: string, text: string, mentions: ChatUser[] = []) =>
      change("note:chat-edit", { messageId, text, ...(mentions.length ? { mentions } : {}) }),
    [change],
  );

  const deleteForEveryone = useCallback((messageId: string) => change("note:chat-delete", { messageId }), [change]);

  /** Call on each keystroke; tells others at most every 2 seconds. */
  const notifyTyping = useCallback(() => {
    const me = identityRef.current;
    const now = Date.now();
    if (!me || now - lastTypingSent.current < TYPING_SEND_EVERY_MS) return;
    lastTypingSent.current = now;
    getSocket().emit("note:typing", {
      noteId,
      user: { id: me.id, name: me.name, color: me.color },
      ...(channelRef.current ? { groupId: channelRef.current } : {}),
    });
  }, [noteId]);

  /** Group actions: they resolve to an error message, or null when done. */
  const groupCall = useCallback(
    (event: string, payload: Record<string, unknown>) =>
      new Promise<string | null>((resolve) => {
        const me = identityRef.current;
        if (!me) return resolve("Not ready yet");
        getSocket()
          .timeout(10000)
          .emit(event, { noteId, secret: me.secret, user: { id: me.id, name: me.name, color: me.color }, ...payload }, (error: unknown, result: Ack) => {
            if (error) return resolve("Couldn’t reach the server. Try again.");
            resolve(result.ok ? null : result.error);
          });
      }),
    [noteId],
  );

  const createGroup = useCallback(
    (name: string, members: ChatUser[], historyForNew: boolean) => groupCall("note:group-create", { name, members, historyForNew }),
    [groupCall],
  );
  const updateGroup = useCallback(
    (groupId: string, patch: { name?: string; members?: ChatUser[]; historyForNew?: boolean }) => groupCall("note:group-update", { groupId, ...patch }),
    [groupCall],
  );
  const leaveGroup = useCallback((groupId: string) => groupCall("note:group-leave", { groupId }), [groupCall]);
  const deleteGroup = useCallback((groupId: string) => groupCall("note:group-delete", { groupId }), [groupCall]);
  const setHistoryForNewcomers = useCallback(
    (value: boolean) => groupCall("note:chat-settings", { settings: { historyForNewcomers: value } }),
    [groupCall],
  );

  /** Hand the note over to someone else (they become the owner; you don't). */
  const transferOwner = useCallback(
    (to: ChatUser) =>
      new Promise<string | null>((resolve) => {
        const me = identityRef.current;
        if (!me?.secret) return resolve("Not ready yet");
        getSocket()
          .timeout(10000)
          .emit("note:transfer-owner", { noteId, secret: me.secret, to: { id: to.id, name: to.name, color: to.color } }, (error: unknown, result: Ack) => {
            if (error) return resolve("Couldn’t reach the server. Try again.");
            resolve(result.ok ? null : result.error);
          });
      }),
    [noteId],
  );

  return {
    messages,
    loaded,
    online,
    away,
    // Only who's typing in the chat you're looking at.
    typing: typing.filter((t) => t.groupId === channel).map((t) => t.user),
    groups,
    channel,
    setChannel,
    unread,
    settings,
    isOwner,
    ownerId,
    protectedNote,
    transferOwner,
    idTaken,
    createGroup,
    updateGroup,
    leaveGroup,
    deleteGroup,
    setHistoryForNewcomers,
    send,
    react,
    editMessage,
    deleteForEveryone,
    notifyTyping,
  };
}
