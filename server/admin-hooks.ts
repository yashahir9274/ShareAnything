import type { AwayUser, ChatMessage, ChatUser } from "../src/lib/chat";

/** What the admin panel needs from the live (Socket.io) side. Set by socket.ts at startup. */
export type AdminSocketHooks = {
  /** Open connections right now. */
  onlineCount(): number;
  /** Notes someone has open right now, with how many people. */
  openNotes(): Map<string, number>;
  /** Tells everyone in a deleted note and closes it for them. */
  noteDeleted(noteId: string): void;
  /** Shows changed chat messages (e.g. removed by the admin) to everyone in the note. */
  messagesChanged(noteId: string, messages: ChatMessage[]): void;
  /** Who is in a note now, and who was there recently. */
  people(noteId: string): Promise<{ here: ChatUser[]; away: AwayUser[] }>;
  /** Removes a person from a note: sends them out now and keeps them out. */
  removeUser(noteId: string, user: ChatUser): Promise<void>;
  /** The admin cleared a note's whole chat: empty it for everyone who has the note open. */
  chatCleared(noteId: string): void;
  /** The admin removed a note's password. */
  passwordRemoved(noteId: string): void;
  /** The admin made someone else the note's owner. */
  ownerChanged(noteId: string): void;
};

let hooks: AdminSocketHooks | null = null;

export function setAdminSocketHooks(value: AdminSocketHooks) {
  hooks = value;
}

export function adminSocket(): AdminSocketHooks | null {
  return hooks;
}
