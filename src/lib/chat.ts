/** Chat and presence types shared by client and server. */

import type { FileKind } from "./files";
import type { ChatGif } from "./gifs";

export const CHAT_LIMITS = {
  textMax: 2000,
  nameMax: 40,
  /** Messages kept per note (oldest are dropped). */
  historyMax: 2000,
  /** Messages sent to a client when it opens the chat. */
  historyPage: 200,
  /** Files per message. */
  attachmentsMax: 10,
  /** People @mentioned per message. */
  mentionsMax: 20,
  /** Different emoji reactions per message, and people per reaction. */
  reactionsMax: 20,
  reactionUsersMax: 200,
  /** How much of the original a reply quotes. */
  replySnippetMax: 140,
  /** Like WhatsApp: edit your message for 15 minutes, delete it for everyone for 2 days. */
  editWindowMs: 15 * 60 * 1000,
  deleteWindowMs: 2 * 24 * 60 * 60 * 1000,
} as const;

/** Avatar colours people are assigned (contrast-checked against white text). */
export const USER_COLORS = [
  "#c2410c",
  "#0f766e",
  "#1d4ed8",
  "#7c3aed",
  "#be185d",
  "#b45309",
  "#047857",
  "#4338ca",
] as const;

/** Who someone is in a note. Chosen on their device; not an account. */
export type ChatUser = {
  id: string;
  name: string;
  color: string;
};

/** A file from the note's Files, shown inside a chat message. */
export type ChatAttachment = {
  id: string;
  name: string;
  kind: FileKind;
  size: number;
  mime: string;
};

export type ChatMessage = {
  id: string;
  author: ChatUser;
  text: string;
  createdAt: string;
  attachments?: ChatAttachment[];
  /** People @mentioned in the text (each appears as "@Name"). */
  mentions?: ChatUser[];
  /** Emoji reactions, in the order they were first added. */
  reactions?: ChatReaction[];
  /** The message this one replies to (a short quote of it). */
  replyTo?: ChatReplyRef;
  /** When the author last edited the text. */
  editedAt?: string;
  /** Deleted for everyone by its author: no text, files or reactions left. */
  deleted?: boolean;
  /** Whether its author can still edit/delete it (false for old messages from before this existed). */
  ownable?: boolean;
  /** A GIF sent with the message. */
  gif?: ChatGif;
  /** The text has @everyone (or @all): everyone in the note is notified. */
  mentionsAll?: boolean;
  /** Sent in a private group (only its members ever receive it). Missing = the note's main chat. */
  groupId?: string;
};

/** A private group inside a note's chat, as its members see it. */
export type ChatGroup = {
  id: string;
  name: string;
  /** Who made it: only they can rename it, change members or delete it. */
  owner: ChatUser;
  members: ChatUser[];
  /** People added later see the group's earlier messages. */
  historyForNew: boolean;
  createdAt: string;
};

/** Chat settings for a note (changed by the note's owner). */
export type ChatSettings = {
  /** People who open the note for the first time see earlier messages. */
  historyForNewcomers: boolean;
};
export const DEFAULT_CHAT_SETTINGS: ChatSettings = { historyForNewcomers: true };

export const GROUP_LIMITS = { nameMax: 40, membersMax: 50, groupsPerNote: 50 };

/** A group name: one line, trimmed, at most GROUP_LIMITS.nameMax characters. */
export function cleanGroupName(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const name = input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, GROUP_LIMITS.nameMax);
  return name || null;
}

export type ChatReaction = { emoji: string; users: ChatUser[] };

export type ChatReplyRef = {
  id: string;
  author: ChatUser;
  /** The start of the original text ("" if it only had files). */
  text: string;
  /** How many files the original had. */
  files?: number;
  /** The original was deleted for everyone. */
  deleted?: boolean;
  /** The original was (or had) a GIF. */
  gif?: boolean;
};

/** Quick reactions shown when hovering a message. */
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"] as const;

const EMOJI_PART = /\p{Extended_Pictographic}|\p{Regional_Indicator}/gu;
const EMOJI_MODIFIERS = /[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{200D}\u{20E3}\u{E0020}-\u{E007F}]/gu;

/** A single emoji (incl. skin tones, flags, ZWJ sequences); nothing else. */
export function isReactionEmoji(value: unknown): value is string {
  if (typeof value !== "string" || !value || value.length > 16) return false;
  if (!value.match(EMOJI_PART)) return false;
  // Whatever is left after removing emoji and their joiners/modifiers must be nothing.
  return value.replace(EMOJI_PART, "").replace(EMOJI_MODIFIERS, "") === "";
}

/** Someone who's been in the note but isn't right now. */
export type AwayUser = {
  user: ChatUser;
  /** When they last had the note open (or last wrote in it). */
  lastSeen: string;
  /** They'll get a push notification for new messages. */
  notified: boolean;
};

export type PresenceList = {
  noteId: string;
  users: ChatUser[];
  /** People who were here recently, newest first (not the ones online). */
  away?: AwayUser[];
};

export type TypingEvent = {
  noteId: string;
  user: ChatUser;
  /** Typing in a private group (only its members are told). */
  groupId?: string;
};

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

/** Trims a display name and strips control characters; null if nothing usable is left. */
export function cleanName(name: unknown): string | null {
  if (typeof name !== "string") return null;
  const cleaned = name.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, CHAT_LIMITS.nameMax) : null;
}

/** Validates a user object coming from a client. */
export function cleanUser(input: unknown): ChatUser | null {
  if (!input || typeof input !== "object") return null;
  const { id, name, color } = input as Record<string, unknown>;
  const cleanedName = cleanName(name);
  if (typeof id !== "string" || !USER_ID_PATTERN.test(id) || !cleanedName) return null;
  const safeColor = (USER_COLORS as readonly string[]).includes(color as string) ? (color as string) : USER_COLORS[0];
  return { id, name: cleanedName, color: safeColor };
}

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/**
 * Mentions sent with a message: real users whose "@Name" is in the text,
 * without duplicates or the author. Anything else is dropped.
 */
export function cleanMentions(input: unknown, text: string, authorId: string): ChatUser[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const mentions: ChatUser[] = [];
  const lower = text.toLowerCase();
  for (const item of input.slice(0, CHAT_LIMITS.mentionsMax)) {
    const user = cleanUser(item);
    // Case doesn't matter: "@yash" mentions Yash.
    if (!user || user.id === authorId || seen.has(user.id) || !lower.includes(`@${user.name.toLowerCase()}`)) continue;
    seen.add(user.id);
    mentions.push(user);
  }
  return mentions;
}

/** "@everyone" / "@all" as a word: notifies everyone in the note. */
export const MENTION_ALL_PATTERN = /(^|[\s(])@(everyone|all)(?=$|[\s.,!?;:)])/i;

export function mentionsEveryone(text: string) {
  return MENTION_ALL_PATTERN.test(text);
}
