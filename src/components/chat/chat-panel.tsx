"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useDialogs } from "@/components/dialogs";
import { FilePreview } from "@/components/media/file-preview";
import { Modal } from "@/components/media/modal";
import { CHAT_LIMITS, type AwayUser, type ChatMessage, type ChatUser } from "@/lib/chat";
import { PeoplePanel, type Ownership } from "./people-panel";
import { fileRawUrl, formatBytes, type NoteFile } from "@/lib/files";
import { MessageAttachments, PendingAttachments, type PendingAttachment } from "./chat-attachments";
import { VOICE_MAX_SECONDS, canRecordVoice, clock, useVoiceRecorder } from "./voice";
import { EmojiPicker } from "./emoji-picker";
import { SafeViewToggle } from "./blurred-media";
import { GifMessage } from "./gif-picker";
import type { ChatGif } from "@/lib/gifs";
import { EVERYONE_ID, MentionPicker, MessageText, findMentionQuery, matchMentions, type MentionOption } from "./mentions";
import { isJumboEmoji } from "./fluent-emoji";
import { ShortcodePicker, emojiForCode, findShortcodeQuery, matchShortcodes } from "./emoji-shortcodes";
import { hideMessageForMe, useHiddenMessages } from "@/lib/hidden-messages";
import {
  MessageActions,
  ReactionChips,
  ReplyQuote,
  ReplyingTo,
  TypingBubble,
  useCanHover,
  type MessageMenuItem,
} from "./message-extras";
import { clearIdentityName, setIdentityName, type Identity } from "@/lib/identity";
import { getSocket } from "@/lib/socket";

/** Asks the server whether a name is allowed (blocked words). Resolves to a problem or null. */
async function checkName(name: string): Promise<string | null> {
  try {
    const result = (await getSocket().timeout(6000).emitWithAck("name:check", { name })) as { ok: boolean; error?: string };
    return result.ok ? null : (result.error ?? "That name isn’t allowed.");
  } catch {
    return null; // offline: the server still refuses blocked names when you chat
  }
}
import { Avatar } from "./avatars";

type ChatPanelProps = {
  /** The row of chats (Everyone + private groups), shown under the header. */
  channelBar?: ReactNode;
  /** Who owns the note, and handing it over (shown in the people list). */
  ownership?: Ownership;
  /** Shown when the open chat has no messages yet (e.g. a new group). */
  emptyHint?: string;
  /** Scroll to this message once it's on screen (opened from a notification). */
  focusMessage?: { id: string; at: number } | null;
  onFocusDone?: () => void;
  messages: ChatMessage[];
  loaded: boolean;
  online: ChatUser[];
  /** People who were here recently (last seen, notified or not). */
  away: AwayUser[];
  typing: ChatUser[];
  identity: Identity | null;
  onSend: (
    text: string,
    attachmentIds?: string[],
    mentions?: ChatUser[],
    replyTo?: string,
    gif?: ChatGif,
  ) => Promise<string | null>;
  /** Toggle your emoji reaction on a message. Resolves to an error message or null. */
  onReact: (messageId: string, emoji: string) => Promise<string | null>;
  /** Edit the text of your own message. Resolves to an error message or null. */
  onEdit: (messageId: string, text: string, mentions?: ChatUser[]) => Promise<string | null>;
  /** Delete your own message for everyone. Resolves to an error message or null. */
  onDeleteForEveryone: (messageId: string) => Promise<string | null>;
  /** Used to remember "delete for me" per note. */
  noteId: string;
  onTyping: () => void;
  /** First click inside the chat (used to ask for notifications when Chat was opened by link). */
  onFirstInteraction?: () => void;
  /** The note's current files (attachments that were deleted show as removed). */
  files: NoteFile[];
  maxFileSize?: number;
  /** Uploads files into the note's Files; resolves per file to the stored file or an Error. */
  onAttach: (files: File[]) => Promise<Array<NoteFile | Error>>;
};

const GROUP_WINDOW_MS = 5 * 60 * 1000;

function timeLabel(iso: string) {
  return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function dayLabel(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return date.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" });
}

/** Turns plain-text URLs into links (rendered as text nodes, so no HTML injection). */
export function ChatPanel({
  messages,
  loaded,
  online,
  away,
  typing,
  identity,
  onSend,
  onReact,
  onEdit,
  onDeleteForEveryone,
  noteId,
  onTyping,
  onFirstInteraction,
  files,
  maxFileSize,
  onAttach,
  focusMessage,
  onFocusDone,
  channelBar,
  ownership,
  emptyHint,
}: ChatPanelProps) {
  const dialogs = useDialogs();
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const stickToBottom = useRef(true);
  const pendingCounter = useRef(0);
  const [draft, setDraft] = useState("");
  const [nameDraft, setNameDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pending, setPending] = useState<PendingAttachment[]>([]);
  const [dragging, setDragging] = useState(false);
  const [previewFile, setPreviewFile] = useState<NoteFile | null>(null);
  const dragDepth = useRef(0);
  // @mentions: the "@query" being typed, which suggestion is highlighted, and who was picked.
  const [mention, setMention] = useState<{ start: number; query: string } | null>(null);
  const [mentionIndex, setMentionIndex] = useState(0);
  const picked = useRef(new Map<string, ChatUser>());
  // Replies and reactions.
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  /** Message the emoji picker will react to (instead of typing into the box). */
  const [reactTarget, setReactTarget] = useState<string | null>(null);
  /** On touch screens, the message whose action bar was tapped open. */
  const [activeMessage, setActiveMessage] = useState<string | null>(null);
  const canHover = useCanHover();
  /** Touch screens: no keyboard shortcuts to advertise, and little room for hints. */
  const coarse = !canHover;

  async function react(messageId: string, emoji: string) {
    setActiveMessage(null);
    const problem = await onReact(messageId, emoji);
    if (problem) setError(problem);
  }

  function startReply(message: ChatMessage) {
    setReplyTo(message);
    setActiveMessage(null);
    inputRef.current?.focus();
  }

  /** Scrolls to the original of a reply and flashes it. */
  function jumpTo(messageId: string) {
    const row = document.getElementById(`msg-${messageId}`);
    if (!row) {
      dialogs.notify("That message is too old to show here.");
      return;
    }
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    row.classList.remove("chat-flash");
    void row.offsetWidth; // restart the animation
    row.classList.add("chat-flash");
  }
  /** Everyone you can mention: people online first, then others who've chatted here. */
  const people = useMemo(() => {
    const list = new Map<string, MentionOption>();
    for (const user of online) if (user.id !== identity?.id) list.set(user.id, { user, online: true });
    for (const entry of away) {
      if (entry.user.id !== identity?.id && !list.has(entry.user.id)) {
        list.set(entry.user.id, { user: entry.user, online: false, notified: entry.notified });
      }
    }
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      const author = messages[i].author;
      if (author.id !== identity?.id && !list.has(author.id)) list.set(author.id, { user: author, online: false });
    }
    return [...list.values()];
  }, [online, away, messages, identity?.id]);
  const suggestions: MentionOption[] = useMemo(() => {
    if (!mention) return [];
    const q = mention.query.toLowerCase();
    const matched = matchMentions(
      people.map((option) => ({ ...option.user, online: option.online, notified: option.notified })),
      mention.query,
    ).map(({ online: isOnline, notified, ...user }) => ({ user, online: isOnline, notified }));
    const everyone: MentionOption = { user: { id: EVERYONE_ID, name: "everyone", color: "" }, online: true };
    const wantsEveryone = !/\s/.test(q) && ("everyone".startsWith(q) || (q.length > 0 && "all".startsWith(q)));
    if (!wantsEveryone) return matched;
    return q ? [everyone, ...matched] : [...matched, everyone];
  }, [mention, people]);

  // ":lol" emoji suggestions.
  const [shortcode, setShortcode] = useState<{ start: number; query: string } | null>(null);
  const [shortcodeIndex, setShortcodeIndex] = useState(0);
  const emojiMatches = shortcode ? matchShortcodes(shortcode.query) : [];

  // Editing one of your messages / deleting a message.
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  /** The message being deleted, and how old it was when you chose Delete. */
  const [deleting, setDeleting] = useState<{ message: ChatMessage; age: number } | null>(null);
  const hidden = useHiddenMessages(noteId);
  /** "Sam is away — they'll get a notification", shown briefly after mentioning someone who's away. */
  const [awayHint, setAwayHint] = useState("");
  const awayHintTimer = useRef<number | undefined>(undefined);

  function updateShortcode(value: string, caret: number | null) {
    const next = caret === null ? null : findShortcodeQuery(value, caret);
    if (!next) {
      if (shortcode) setShortcode(null);
      return;
    }
    if (shortcode?.start === next.start && shortcode.query === next.query) return;
    setShortcodeIndex(0);
    setShortcode(next);
  }

  /** Replaces ":query" before the caret with the emoji. */
  function pickShortcode(char: string) {
    if (!shortcode) return;
    const input = inputRef.current;
    const caret = input?.selectionStart ?? draft.length;
    const next = `${draft.slice(0, shortcode.start)}${char}${draft.slice(caret)}`.slice(0, CHAT_LIMITS.textMax);
    setDraft(next);
    setShortcode(null);
    input?.focus();
    const at = shortcode.start + char.length;
    window.setTimeout(() => input?.setSelectionRange(at, at), 0);
  }

  /** ":lol:" typed in full turns straight into 😆. Returns the new text, or null if nothing changed. */
  function convertShortcode(value: string, caret: number | null): { text: string; caret: number } | null {
    if (caret === null) return null;
    const match = value.slice(0, caret).match(/(^|[\s(]):([a-z0-9_+-]{2,30}):$/i);
    const char = match ? emojiForCode(match[2]) : null;
    if (!match || !char) return null;
    const start = caret - match[2].length - 2;
    return { text: `${value.slice(0, start)}${char}${value.slice(caret)}`, caret: start + char.length };
  }

  function updateSuggestions(value: string, caret: number | null) {
    updateMention(value, caret);
    updateShortcode(value, caret);
  }

  function startEdit(message: ChatMessage) {
    setEditing(message);
    setReplyTo(null);
    setPending([]);
    setDraft(message.text);
    setActiveMessage(null);
    const input = inputRef.current;
    input?.focus();
    window.setTimeout(() => input?.setSelectionRange(message.text.length, message.text.length), 0);
  }

  function cancelEdit() {
    setEditing(null);
    setDraft("");
  }

  /** The "⋯" menu for a message. */
  function menuFor(message: ChatMessage, mine: boolean): MessageMenuItem[] {
    const age = messageAge(message);
    const items: MessageMenuItem[] = [];
    if (mine && !message.deleted && message.text) {
      items.push({
        label: "Edit",
        onSelect: () => startEdit(message),
        disabledReason: !message.ownable
          ? "Sent before editing was available"
          : age > CHAT_LIMITS.editWindowMs
            ? "Messages can be edited for 15 minutes"
            : undefined,
      });
    }
    if (!message.deleted && message.text) {
      items.push({
        label: "Copy text",
        onSelect: () => {
          void navigator.clipboard?.writeText(message.text).then(
            () => dialogs.notify("Copied"),
            () => dialogs.notify("Couldn’t copy", "error"),
          );
        },
      });
    }
    items.push({ label: "Delete…", danger: true, onSelect: () => setDeleting({ message, age }) });
    return items;
  }

  function updateMention(value: string, caret: number | null) {
    const next = caret === null ? null : findMentionQuery(value, caret);
    if (!next) {
      if (mention) setMention(null);
      return;
    }
    if (mention?.start === next.start && mention.query === next.query) return;
    setMentionIndex(0);
    setMention(next);
  }

  function pickMention(user: ChatUser) {
    if (!mention) return;
    const input = inputRef.current;
    const caret = input?.selectionStart ?? draft.length;
    const inserted = `@${user.name} `;
    const next = `${draft.slice(0, mention.start)}${inserted}${draft.slice(caret)}`.slice(0, CHAT_LIMITS.textMax);
    if (user.id !== EVERYONE_ID) picked.current.set(user.id, user);
    setDraft(next);
    setMention(null);
    input?.focus();
    const at = mention.start + inserted.length;
    window.setTimeout(() => input?.setSelectionRange(at, at), 0);
  }

  /** Everyone whose "@Name" is still in the text (picked from the list, or typed out in full). */
  function mentionsIn(text: string) {
    const candidates = new Map(picked.current);
    for (const option of people) candidates.set(option.user.id, option.user);
    const lower = text.toLowerCase();
    // "@yash" and "@Yash" both count; no need to pick from the list.
    return [...candidates.values()].filter((user) => lower.includes(`@${user.name.toLowerCase()}`));
  }

  const available = useMemo(() => new Map(files.map((file) => [file.id, file])), [files]);
  const readyIds = pending.filter((item) => item.status === "ready" && item.file).map((item) => item.file!.id);
  const uploading = pending.some((item) => item.status === "uploading");

  /** Uploads picked/dropped/pasted files right away; they're sent with the next message. */
  const attach = useCallback(
    async (list: File[]) => {
      if (!list.length) return;
      const room = CHAT_LIMITS.attachmentsMax - pending.length;
      if (room <= 0) {
        setError(`Up to ${CHAT_LIMITS.attachmentsMax} files per message.`);
        return;
      }
      const chosen = list.slice(0, room);
      const items: PendingAttachment[] = chosen.map((file) => ({
        key: `p${(pendingCounter.current += 1)}`,
        name: file.name || "pasted-file",
        status: "uploading",
      }));
      setPending((current) => [...current, ...items]);
      setError(list.length > room ? `Only the first ${room} files were added (${CHAT_LIMITS.attachmentsMax} per message).` : "");
      const results = await onAttach(chosen);
      setPending((current) =>
        current.map((item) => {
          const index = items.findIndex((i) => i.key === item.key);
          if (index < 0) return item;
          const result = results[index];
          return result instanceof Error || !result
            ? { ...item, status: "error", error: result?.message ?? "Upload failed" }
            : { ...item, status: "ready", file: result };
        }),
      );
      inputRef.current?.focus();
    },
    [onAttach, pending.length],
  );

  // ---- voice messages: record → upload to Files → send as an attachment ----
  const voice = useVoiceRecorder({ onError: setError, onLimit: (file) => void sendVoice(file) });
  const [voiceSending, setVoiceSending] = useState(false);
  const [canVoice, setCanVoice] = useState(false);
  useEffect(() => {
    // Checked after mounting: the server render can't know.
    const id = window.setTimeout(() => setCanVoice(canRecordVoice()), 0);
    return () => window.clearTimeout(id);
  }, []);

  async function sendVoice(file: File | null) {
    if (!file) {
      setError("Nothing was recorded. Try again.");
      return;
    }
    setVoiceSending(true);
    setError("");
    stickToBottom.current = true;
    const [result] = await onAttach([file]);
    if (!result || result instanceof Error) {
      setVoiceSending(false);
      setError(result instanceof Error ? result.message : "Couldn’t upload the voice message.");
      return;
    }
    const problem = await onSend("", [result.id], [], replyTo?.id);
    setVoiceSending(false);
    if (problem) {
      setError(problem);
      return;
    }
    setReplyTo(null);
  }
  /** Sends a GIF straight away (as its own message, replying if a reply is in progress). */
  async function sendGif(gif: ChatGif) {
    setEmojiOpen(false);
    setError("");
    stickToBottom.current = true;
    const problem = await onSend("", [], [], replyTo?.id, gif);
    if (problem) {
      setError(problem);
      return;
    }
    setReplyTo(null);
    inputRef.current?.focus();
  }

  function pickEmoji(emoji: string) {
    if (reactTarget) {
      const target = reactTarget;
      setReactTarget(null);
      setEmojiOpen(false);
      void react(target, emoji);
      return;
    }
    insertEmoji(emoji);
  }

  function insertEmoji(emoji: string) {
    const input = inputRef.current;
    const start = input?.selectionStart ?? draft.length;
    const end = input?.selectionEnd ?? draft.length;
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`.slice(0, CHAT_LIMITS.textMax);
    setDraft(next);
    setEmojiOpen(false);
    // Focus now (keeps the keyboard in the message box); place the caret once React has updated the text.
    input?.focus();
    const caret = start + emoji.length;
    window.setTimeout(() => input?.setSelectionRange(caret, caret), 0);
  }

  function onDragEnter(event: DragEvent) {
    if (!event.dataTransfer.types.includes("Files")) return;
    dragDepth.current += 1;
    setDragging(true);
  }
  function onDragLeave() {
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (!dragDepth.current) setDragging(false);
  }
  function onDrop(event: DragEvent) {
    if (!event.dataTransfer.files.length) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    void attach(Array.from(event.dataTransfer.files));
  }
  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const pasted = Array.from(event.clipboardData.files);
    if (!pasted.length) return;
    event.preventDefault();
    void attach(pasted);
  }

  // Group consecutive messages from the same person (within 5 minutes) and add day separators.
  const rows = useMemo(() => {
    const shown = messages.filter((message) => !hidden.has(message.id));
    return shown.map((message, index) => {
      const previous = shown[index - 1];
      const newDay = !previous || dayLabel(previous.createdAt) !== dayLabel(message.createdAt);
      const grouped =
        !newDay &&
        previous?.author.id === message.author.id &&
        new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() < GROUP_WINDOW_MS;
      return { message, newDay, grouped };
    });
  }, [messages, hidden]);

  // Keep the newest message in view unless the reader has scrolled up.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (list && stickToBottom.current) list.scrollTop = list.scrollHeight;
  }, [messages, typing.length]);

  // Opened from a notification: scroll to that message and flash it (once the history has loaded).
  useEffect(() => {
    if (!focusMessage || !loaded) return;
    const row = document.getElementById(`msg-${focusMessage.id}`);
    if (!row) {
      // Deleted, cleared, or too old to show here: show the newest messages instead.
      stickToBottom.current = true;
      const list = listRef.current;
      if (list) list.scrollTop = list.scrollHeight;
      onFocusDone?.();
      return;
    }
    stickToBottom.current = false;
    const frame = requestAnimationFrame(() => {
      row.scrollIntoView({ block: "center" });
      row.classList.remove("chat-flash");
      void row.offsetWidth; // restart the animation
      row.classList.add("chat-flash");
      onFocusDone?.();
    });
    return () => cancelAnimationFrame(frame);
  }, [focusMessage, loaded, messages, onFocusDone]);

  useEffect(() => {
    // Not when arriving from a notification: the keyboard would cover the message.
    if (identity?.named && !focusMessage) inputRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identity?.named]);

  /** Whether you're at the newest message, and how many messages there were when you last were. */
  const [atBottom, setAtBottom] = useState(true);
  const [seenCount, setSeenCount] = useState(0);
  const unseen = atBottom ? 0 : Math.max(0, rows.length - seenCount);

  function onScroll() {
    const list = listRef.current;
    if (!list) return;
    const bottom = list.scrollHeight - list.scrollTop - list.clientHeight < 80;
    stickToBottom.current = bottom;
    if (bottom !== atBottom) setAtBottom(bottom);
    if (bottom && seenCount !== rows.length) setSeenCount(rows.length);
  }

  function jumpToLatest() {
    const list = listRef.current;
    if (!list) return;
    stickToBottom.current = true;
    list.scrollTo({ top: list.scrollHeight, behavior: "smooth" });
  }

  async function submit(event?: FormEvent) {
    event?.preventDefault();
    const text = draft.trim();
    if (editing) {
      if (sending) return;
      if (!text && !editing.attachments?.length) {
        setError("A message can’t be empty — delete it instead.");
        return;
      }
      setSending(true);
      setError("");
      const problem = await onEdit(editing.id, text, mentionsIn(text));
      setSending(false);
      if (problem) {
        setError(problem);
        return;
      }
      setEditing(null);
      setDraft("");
      setMention(null);
      setShortcode(null);
      inputRef.current?.focus();
      return;
    }
    if ((!text && !readyIds.length) || sending) return;
    if (uploading) {
      setError("Wait for the files to finish uploading.");
      return;
    }
    setSending(true);
    setError("");
    stickToBottom.current = true;
    const mentioned = mentionsIn(text);
    const problem = await onSend(text, readyIds, mentioned, replyTo?.id);
    if (!problem) {
      const awayMentioned = mentioned
        .map((user) => people.find((p) => p.user.id === user.id))
        .filter((p): p is MentionOption => Boolean(p && !p.online));
      if (awayMentioned.length) {
        const first = awayMentioned[0];
        const names = awayMentioned.map((p) => p.user.name.split(/\s+/)[0]);
        const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
        const allNotified = awayMentioned.every((p) => p.notified);
        setAwayHint(
          names.length === 1
            ? `${who} is away — ${first.notified ? "they'll get a notification" : "notifications are off for them"}`
            : `${who} are away — ${allNotified ? "they'll get a notification" : "some have notifications off"}`,
        );
        window.clearTimeout(awayHintTimer.current);
        awayHintTimer.current = window.setTimeout(() => setAwayHint(""), 7000);
      }
    }
    setSending(false);
    if (problem) {
      setError(problem);
      return;
    }
    setDraft("");
    setPending([]);
    setMention(null);
    setShortcode(null);
    picked.current.clear();
    setReplyTo(null);
    inputRef.current?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // The ":emoji" list takes the arrow keys, Enter/Tab and Escape while it's open.
    if (shortcode) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setShortcode(null);
        return;
      }
      if (emojiMatches.length) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const step = event.key === "ArrowDown" ? 1 : -1;
          setShortcodeIndex((index) => (index + step + emojiMatches.length) % emojiMatches.length);
          return;
        }
        if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          pickShortcode(emojiMatches[Math.min(shortcodeIndex, emojiMatches.length - 1)].char);
          return;
        }
      }
    }
    if (event.key === "Escape" && editing) {
      event.preventDefault();
      event.stopPropagation();
      cancelEdit();
      return;
    }
    // The @mention list takes the arrow keys, Enter/Tab and Escape while it's open.
    if (mention) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setMention(null);
        return;
      }
      if (suggestions.length) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          const step = event.key === "ArrowDown" ? 1 : -1;
          setMentionIndex((index) => (index + step + suggestions.length) % suggestions.length);
          return;
        }
        if ((event.key === "Enter" || event.key === "Tab") && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          pickMention(suggestions[Math.min(mentionIndex, suggestions.length - 1)].user);
          return;
        }
      }
    }
    if (event.key === "Escape" && replyTo) {
      event.preventDefault();
      event.stopPropagation();
      setReplyTo(null);
      return;
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void submit();
      return;
    }
    // Ctrl + / (⌘ + / on Mac) opens the emoji picker. Uses the physical key, so any layout works.
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.code === "Slash" || event.key === "/")) {
      event.preventDefault();
      setEmojiOpen(true);
    }
  }

  async function rename() {
    const name = await dialogs.prompt({
      title: "Your name",
      label: "Shown to others in this note’s chat",
      defaultValue: identity?.named ? identity.name : "",
      placeholder: "e.g. Yash",
      confirmLabel: "Save",
      validate: (value) => (value ? null : "Enter a name."),
    });
    if (!name) return;
    const problem = await checkName(name);
    if (problem) {
      dialogs.notify(problem, "error");
      return;
    }
    setIdentityName(name);
  }

  // A name chosen before a word was blocked: ask for a new one.
  const namedAs = identity?.named ? identity.name : null;
  useEffect(() => {
    if (!namedAs) return;
    let cancelled = false;
    void checkName(namedAs).then((problem) => {
      if (cancelled || !problem) return;
      clearIdentityName();
      setError(problem);
    });
    return () => {
      cancelled = true;
    };
  }, [namedAs]);

  const me = identity?.id;

  return (
    <div
      className="relative flex min-h-0 flex-1 flex-col"
      onPointerDown={onFirstInteraction}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={onDrop}
    >
      {/* Header: who's here, who you are, notifications */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line/80 px-3 py-2 sm:flex-wrap sm:gap-3 sm:px-6 sm:py-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* Phones: the tab already says "Chat", so the title gives its row to the messages. */}
          <h2 className="hidden font-display text-3xl tracking-tight text-ink sm:block">Chat</h2>
          <PeoplePanel online={online} away={away} meId={identity?.id} ownership={ownership} />
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {identity ? (
            <button
              type="button"
              onClick={() => void rename()}
              aria-label={`Your name: ${identity.name}. Change it`}
              className="inline-flex h-9 items-center gap-2 rounded-full bg-surface px-1 text-xs font-medium text-ink transition hover:bg-paper sm:px-2 sm:pr-3"
              title="Change your name"
            >
              <Avatar user={identity} size="sm" />
              <span className="hidden max-w-28 truncate sm:inline">{identity.name}</span>
              <svg viewBox="0 0 24 24" className="hidden h-3.5 w-3.5 text-ink-muted sm:block" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M4 20h4L19 9l-4-4L4 16z" />
              </svg>
            </button>
          ) : null}
          <SafeViewToggle />
        </div>
      </div>

      {channelBar}

      {/* Messages */}
      <div
        ref={listRef}
        onScroll={onScroll}
        className="editor-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
      >
        {!loaded ? (
          <p className="py-10 text-center text-sm text-ink-muted animate-soft-pulse">Loading messages…</p>
        ) : !messages.length ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
              <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden>
                <path d="M4 5h16v11H9l-5 4z" />
              </svg>
            </span>
            <p className="font-display text-xl text-ink">No messages yet</p>
            <p className="max-w-xs text-sm text-ink-muted">
              Everyone with this note’s link can chat here. Say hi!
            </p>
          </div>
        ) : (
          <ul className="space-y-1">
            {rows.map(({ message, newDay, grouped }) => {
              const mine = message.author.id === me;
              const mentionsMe =
                !mine && (Boolean(message.mentionsAll) || Boolean(message.mentions?.some((user) => user.id === me)));
              const jumbo = !message.replyTo && isJumboEmoji(message.text);
              return (
                <li key={message.id} id={`msg-${message.id}`} className="rounded-2xl">
                  {newDay ? (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-full border border-line bg-surface px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
                        {dayLabel(message.createdAt)}
                      </span>
                    </div>
                  ) : null}
                  <div className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""} ${grouped ? "" : "mt-3"}`}>
                    <span className="w-8 shrink-0">{!grouped && !mine ? <Avatar user={message.author} /> : null}</span>
                    <div
                      className={`msg-row relative flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}
                      onClick={() => {
                        // Phones: tap a message to show its reactions and Reply.
                        if (!canHover) setActiveMessage((current) => (current === message.id ? null : message.id));
                      }}
                    >
                      <MessageActions
                        mine={mine}
                        visible={activeMessage === message.id}
                        hoverOnly={canHover}
                        reactable={!message.deleted}
                        menu={() => menuFor(message, mine)}
                        myReactions={
                          new Set(
                            (message.reactions ?? []).filter((r) => r.users.some((u) => u.id === me)).map((r) => r.emoji),
                          )
                        }
                        onReact={(emoji) => void react(message.id, emoji)}
                        onMoreReactions={() => {
                          setReactTarget(message.id);
                          setMention(null);
                          setEmojiOpen(true);
                          setActiveMessage(null);
                        }}
                        onReply={() => startReply(message)}
                      />
                      {!grouped ? (
                        <span className="mb-1 px-1 text-[11px] text-ink-muted">
                          {mine ? "You" : <span className="font-semibold" style={{ color: message.author.color }}>{message.author.name}</span>}
                          {" · "}
                          {timeLabel(message.createdAt)}
                        </span>
                      ) : null}
                      {message.replyTo ? (
                        <ReplyQuote
                          reply={message.replyTo}
                          meId={me}
                          mine={mine}
                          onJump={() => jumpTo(message.replyTo!.id)}
                        />
                      ) : null}
                      {message.deleted ? (
                        <p
                          title={new Date(message.createdAt).toLocaleString()}
                          className={`flex items-center gap-1.5 rounded-2xl border border-dashed border-line px-3.5 py-2 text-[14px] italic text-ink-muted ${
                            mine ? "rounded-br-md" : "rounded-bl-md"
                          }`}
                        >
                          <span aria-hidden>🚫</span>
                          {mine ? "You deleted this message" : "This message was deleted"}
                        </p>
                      ) : null}
                      {message.text ? (
                        <p
                          title={new Date(message.createdAt).toLocaleString()}
                          className={`whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[15px] leading-6 ${
                            jumbo
                              ? "px-1 py-0 leading-none"
                              : mine
                              ? "rounded-br-md bg-accent text-on-accent"
                              : mentionsMe
                                ? "rounded-bl-md border border-accent/60 bg-accent-soft text-ink"
                                : "rounded-bl-md border border-line bg-surface text-ink"
                          }`}
                        >
                          <MessageText
                            text={message.text}
                            mentions={message.mentions}
                            mentionsAll={message.mentionsAll}
                            meId={me}
                            mine={mine}
                            emojiSize={jumbo ? "h-12 w-12" : undefined}
                          />
                          {message.editedAt ? (
                            <span
                              className={`ml-1.5 text-[10px] italic ${mine && !jumbo ? "text-on-accent/85" : "text-ink-muted"}`}
                              title={`Edited ${new Date(message.editedAt).toLocaleString()}`}
                            >
                              edited
                            </span>
                          ) : null}
                        </p>
                      ) : null}
                      {message.gif ? <GifMessage gif={message.gif} /> : null}
                      {message.attachments?.length ? (
                        <MessageAttachments
                          attachments={message.attachments}
                          available={available}
                          mine={mine}
                          onOpen={setPreviewFile}
                        />
                      ) : null}
                      {message.reactions?.length ? (
                        <ReactionChips
                          reactions={message.reactions}
                          meId={me}
                          mine={mine}
                          onToggle={(emoji) => void react(message.id, emoji)}
                        />
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {/* Who's typing: shown in the chat, where the next message will appear. */}
        {loaded ? <TypingBubble users={typing} /> : null}
      </div>

      {!atBottom ? (
        <div className="pointer-events-none relative z-10 h-0">
          <button
            type="button"
            onClick={jumpToLatest}
            className="pointer-events-auto absolute -top-12 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink shadow-[0_8px_24px_rgba(11,20,32,0.16)] transition hover:border-accent/60 animate-fade-up"
          >
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
            {unseen ? `${unseen} new message${unseen === 1 ? "" : "s"}` : "Jump to latest"}
          </button>
        </div>
      ) : null}

      {/* Typing + composer */}
      <div className="shrink-0 border-t border-line/80 px-3 pb-3 pt-1.5 sm:px-5">
        {awayHint ? (
          <div className="flex h-7 items-center px-1">
            <span className="truncate text-[11px] text-ink-muted animate-fade-up">{awayHint}</span>
          </div>
        ) : (
          <div className="h-1.5" aria-hidden />
        )}
        {identity && !identity.named ? (
          <form
            className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-3 sm:flex-row sm:items-center"
            onSubmit={async (event) => {
              event.preventDefault();
              if (!nameDraft.trim()) {
                setError("Enter a name to start chatting.");
                return;
              }
              const problem = await checkName(nameDraft);
              if (problem) {
                setError(problem);
                return;
              }
              if (!setIdentityName(nameDraft)) setError("Enter a name to start chatting.");
              else setError("");
            }}
          >
            <span className="text-sm text-ink">
              What should others call you?
            </span>
            <input
              value={nameDraft}
              onChange={(event) => setNameDraft(event.target.value)}
              maxLength={CHAT_LIMITS.nameMax}
              placeholder="Your name"
              autoComplete="nickname"
              className="min-w-0 flex-1 rounded-full border border-line bg-paper-elevated px-4 py-2 text-sm text-ink outline-none focus:border-accent"
            />
            <button type="submit" className="rounded-full bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition hover:brightness-105">
              Start chatting
            </button>
          </form>
        ) : (
          <form onSubmit={(event) => void submit(event)} className="relative">
            {editing ? (
              <div className="mb-2 flex items-center gap-2 rounded-2xl border border-accent/50 bg-accent-soft px-3 py-2 animate-fade-up">
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-accent" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                </svg>
                <div className="min-w-0 flex-1 text-xs">
                  <p className="font-semibold text-ink">Editing message</p>
                  <p className="truncate text-ink-muted">{editing.text}</p>
                </div>
                <button
                  type="button"
                  onClick={cancelEdit}
                  aria-label="Cancel editing (Esc)"
                  title="Cancel editing (Esc)"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface hover:text-ink"
                >
                  ×
                </button>
              </div>
            ) : null}
            {replyTo && !editing ? <ReplyingTo message={replyTo} meId={me} onCancel={() => setReplyTo(null)} /> : null}
            {shortcode && !emojiOpen && !mention ? (
              <ShortcodePicker
                items={emojiMatches}
                query={shortcode.query}
                activeIndex={Math.min(shortcodeIndex, Math.max(0, emojiMatches.length - 1))}
                onPick={(item) => pickShortcode(item.char)}
                onHover={setShortcodeIndex}
              />
            ) : null}
            <PendingAttachments
              items={pending}
              onRemove={(key) => setPending((current) => current.filter((item) => item.key !== key))}
            />
            {mention && suggestions.length && !emojiOpen ? (
              <MentionPicker
                options={suggestions}
                query={mention.query}
                activeIndex={Math.min(mentionIndex, Math.max(0, suggestions.length - 1))}
                onPick={pickMention}
                onHover={setMentionIndex}
              />
            ) : null}
            {emojiOpen ? (
              <EmojiPicker
                onPick={pickEmoji}
                onPickGif={reactTarget || editing ? undefined : (gif) => void sendGif(gif)}
                onClose={() => {
                  setEmojiOpen(false);
                  setReactTarget(null);
                  inputRef.current?.focus();
                }}
              />
            ) : null}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={(event) => {
                if (event.target.files) void attach(Array.from(event.target.files));
                event.target.value = "";
              }}
            />
            {voice.state !== "idle" || voiceSending ? (
              <div className="flex items-center gap-2 rounded-[24px] border border-danger/30 bg-surface p-1.5" role="group" aria-label="Recording a voice message">
                <button
                  type="button"
                  onClick={voice.cancel}
                  disabled={voiceSending}
                  aria-label="Cancel voice message"
                  title="Cancel"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted transition hover:bg-danger/10 hover:text-danger disabled:opacity-40"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
                  </svg>
                </button>
                <span className="flex min-w-0 flex-1 items-center gap-2 px-1 text-sm text-ink" aria-live="polite">
                  {voiceSending ? (
                    <>
                      <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-accent border-t-transparent" aria-hidden />
                      Sending voice message…
                    </>
                  ) : (
                    <>
                      <span className="relative flex h-2.5 w-2.5 shrink-0" aria-hidden>
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-danger opacity-60 motion-reduce:hidden" />
                        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-danger" />
                      </span>
                      <span className="tabular-nums">{voice.state === "starting" ? "Starting…" : clock(voice.seconds)}</span>
                      <span className="truncate text-ink-muted">
                        {voice.seconds > VOICE_MAX_SECONDS - 30 ? `stops at ${clock(VOICE_MAX_SECONDS)}` : "Recording"}
                      </span>
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => void voice.stop().then(sendVoice)}
                  disabled={voice.state !== "recording" || voiceSending}
                  aria-label="Send voice message"
                  className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-accent px-3.5 text-sm font-semibold text-on-accent transition hover:brightness-105 active:scale-95 disabled:opacity-50"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z" />
                  </svg>
                  Send
                </button>
              </div>
            ) : (
            <div className="flex items-end gap-1 rounded-[24px] border border-line bg-surface p-1.5 transition focus-within:border-ink/25">
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                data-emoji-toggle
                onClick={() => setEmojiOpen((open) => !open)}
                aria-label="Emoji (Ctrl + /)"
                title="Emoji (Ctrl + /)"
                aria-expanded={emojiOpen}
                className={`flex h-9 w-9 items-center justify-center rounded-full transition ${
                  emojiOpen ? "bg-accent-soft text-accent" : "text-ink-muted hover:bg-paper hover:text-ink"
                }`}
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
                  <circle cx="12" cy="12" r="9" />
                  <path d="M8.5 14.5s1.3 2 3.5 2 3.5-2 3.5-2M9 9.5h.01M15 9.5h.01" strokeWidth="2.2" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach files"
                title={`Attach files${maxFileSize ? ` (up to ${formatBytes(maxFileSize)} each)` : ""}`}
                className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted transition hover:bg-paper hover:text-ink"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m20.5 11.5-8.4 8.4a5.2 5.2 0 0 1-7.4-7.4l8.4-8.4a3.5 3.5 0 0 1 4.9 4.9l-8.4 8.4a1.7 1.7 0 0 1-2.5-2.5l7.7-7.7" />
                </svg>
              </button>
            </div>
            <textarea
              ref={inputRef}
              value={draft}
              rows={1}
              maxLength={CHAT_LIMITS.textMax}
              onChange={(event) => {
                const converted = convertShortcode(event.target.value, event.target.selectionStart);
                if (converted) {
                  const input = event.target;
                  setDraft(converted.text);
                  setShortcode(null);
                  window.setTimeout(() => input.setSelectionRange(converted.caret, converted.caret), 0);
                  return;
                }
                setDraft(event.target.value);
                setError("");
                updateSuggestions(event.target.value, event.target.selectionStart);
                if (event.target.value) onTyping();
              }}
              onSelect={(event) => updateSuggestions(event.currentTarget.value, event.currentTarget.selectionStart)}
              onBlur={() => {
                setMention(null);
                setShortcode(null);
              }}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              placeholder={editing ? "Edit your message…" : coarse ? "Message" : "Message… (@ mention, : emoji, Ctrl + / picker)"}
              aria-label="Message"
              // A chat box, not a form field: keeps iPhone's AutoFill bar (passwords, cards, address) away.
              autoComplete="off"
              autoCorrect="on"
              enterKeyHint="send"
              name="shareanything-chat-message"
              className="max-h-36 min-h-9 flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] leading-6 text-ink outline-none [field-sizing:content] placeholder:text-ink-muted/70"
            />
            {canVoice && !editing && !draft.trim() && !pending.length ? (
              <button
                type="button"
                onClick={() => void voice.start()}
                aria-label="Record a voice message"
                title="Record a voice message"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition hover:brightness-105 active:scale-95"
              >
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <rect x="9" y="3" width="6" height="11" rx="3" />
                  <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
                </svg>
              </button>
            ) : (
            <button
              type="submit"
              disabled={editing ? sending : (!draft.trim() && !readyIds.length) || sending || uploading}
              aria-label={editing ? "Save edit" : "Send message"}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent transition hover:brightness-105 active:scale-95 disabled:bg-ink/15 disabled:text-ink-muted"
            >
              {editing ? (
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="m5 12 5 5L20 7" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] translate-x-px" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z" />
                </svg>
              )}
            </button>
            )}
            </div>
            )}
          </form>
        )}
        {error ? <p className="mt-1.5 px-1 text-xs text-danger">{error}</p> : null}
        {!error && draft.length > CHAT_LIMITS.textMax * 0.9 ? (
          <p className="mt-1.5 px-1 text-xs text-ink-muted">
            {draft.length}/{CHAT_LIMITS.textMax}
          </p>
        ) : null}
      </div>

      {dragging ? (
        <div className="pointer-events-none absolute inset-2 z-20 flex flex-col items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-accent bg-surface/90">
          <p className="font-display text-2xl text-ink">Drop to send in chat</p>
          <p className="text-sm text-ink-muted">Files are also saved in this note’s Files.</p>
        </div>
      ) : null}

      {previewFile ? (
        <Modal
          title={previewFile.name}
          size="lg"
          onClose={() => setPreviewFile(null)}
          actions={
            <a
              href={fileRawUrl(previewFile.id, true)}
              download
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition hover:border-ink/20"
            >
              Download
            </a>
          }
        >
          <div className="h-[70dvh] min-h-0 p-3 sm:p-5">
            <FilePreview file={previewFile} />
          </div>
        </Modal>
      ) : null}

      {deleting ? (
        <DeleteMessageDialog
          message={deleting.message}
          age={deleting.age}
          mine={deleting.message.author.id === me}
          onClose={() => setDeleting(null)}
          onDeleteForMe={() => {
            hideMessageForMe(noteId, deleting.message.id);
            if (replyTo?.id === deleting.message.id) setReplyTo(null);
            if (editing?.id === deleting.message.id) cancelEdit();
            setDeleting(null);
          }}
          onDeleteForEveryone={async () => {
            const problem = await onDeleteForEveryone(deleting.message.id);
            if (problem) return problem;
            if (replyTo?.id === deleting.message.id) setReplyTo(null);
            if (editing?.id === deleting.message.id) cancelEdit();
            setDeleting(null);
            return null;
          }}
        />
      ) : null}
    </div>
  );
}

/** How long ago a message was sent (ms). Only called from event handlers, never while rendering. */
function messageAge(message: ChatMessage) {
  return Date.now() - Date.parse(message.createdAt);
}

/** Like WhatsApp: your own recent messages can be deleted for everyone; any message for just you. */
function DeleteMessageDialog({
  message,
  age,
  mine,
  onClose,
  onDeleteForMe,
  onDeleteForEveryone,
}: {
  message: ChatMessage;
  /** How old the message was when Delete was chosen (ms). */
  age: number;
  mine: boolean;
  onClose: () => void;
  onDeleteForMe: () => void;
  onDeleteForEveryone: () => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const tooOld = age > CHAT_LIMITS.deleteWindowMs;
  const canEveryone = mine && !message.deleted && Boolean(message.ownable) && !tooOld;
  const whyNot = !mine
    ? null
    : message.deleted
      ? null
      : !message.ownable
        ? "This message was sent before “delete for everyone” was available."
        : tooOld
          ? "Messages can be deleted for everyone for 2 days."
          : null;

  return (
    <Modal title="Delete message?" size="sm" onClose={onClose}>
      <div className="space-y-4 p-5 sm:p-6">
        <p className="text-sm leading-6 text-ink-muted">
          {canEveryone
            ? "Delete for everyone removes it from this chat for all people. Delete for me only hides it on this device."
            : "This hides the message on this device only. Others will still see it."}
        </p>
        {whyNot ? <p className="text-xs text-ink-muted">{whyNot}</p> : null}
        {problem ? <p className="text-sm text-danger">{problem}</p> : null}
        <div className="flex flex-col gap-2">
          {canEveryone ? (
            <button
              type="button"
              data-autofocus
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const error = await onDeleteForEveryone();
                setBusy(false);
                if (error) setProblem(error);
              }}
              className="rounded-full bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:brightness-105 disabled:opacity-50"
            >
              {busy ? "Deleting…" : "Delete for everyone"}
            </button>
          ) : null}
          <button
            type="button"
            data-autofocus={canEveryone ? undefined : true}
            onClick={onDeleteForMe}
            className={`rounded-full px-4 py-2.5 text-sm font-semibold transition ${
              canEveryone
                ? "border border-danger/40 text-danger hover:bg-danger/10"
                : "bg-danger text-white hover:brightness-105"
            }`}
          >
            Delete for me
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink"
          >
            Cancel
          </button>
        </div>
      </div>
    </Modal>
  );
}
