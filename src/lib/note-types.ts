/** Limits shared by client and server. */
export const NOTE_LIMITS = {
  idPattern: /^[A-Za-z0-9_-]{1,64}$/,
  titleMax: 200,
  /** Max size of a note's encoded Yjs state (media is uploaded separately, so this is text). */
  docMaxBytes: 4 * 1024 * 1024,
  passwordMin: 1,
  passwordMax: 200,
  /** Longest "lock again after" time: 30 days, in minutes. */
  relockMaxMinutes: 30 * 24 * 60,
} as const;

/** Whole minutes between 1 and 30 days, or null for "never". */
export function cleanRelockMinutes(value: unknown): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) return undefined;
  const minutes = Math.round(value);
  return minutes >= 1 && minutes <= NOTE_LIMITS.relockMaxMinutes ? minutes : undefined;
}

/**
 * Addresses used by the site's own pages (src/app/<name>/page.tsx), so no note can be made there.
 * Add a name here whenever you add a page at the top level.
 */
export const RESERVED_NOTE_IDS: ReadonlySet<string> = new Set([
  "new",
  "start",
  "faq",
  "how-it-works",
  "online-notepad",
  "share-text-between-phone-and-pc",
  "send-files-without-signup",
  "notepad-pw-alternative",
  "online-clipboard",
  "password-protected-notepad",
  "pastebin-alternative",
  "share-documents-online",
  "wetransfer-alternative",
  "privacy",
  "terms",
  "about",
  "blog",
  "help",
  "features",
  "pricing",
  "contact",
]);

export function isValidNoteId(id: unknown): id is string {
  return typeof id === "string" && NOTE_LIMITS.idPattern.test(id) && !RESERVED_NOTE_IDS.has(id.toLowerCase());
}

/** Sent when a client gets access to a note. `state` is a full Yjs update. */
export type NoteSnapshot = {
  id: string;
  locked: boolean;
  /** Unlocked viewers must re-enter the password this many minutes after unlocking (null = never). */
  relockMinutes: number | null;
  state: Uint8Array;
  /** Server's Yjs state vector, so the client can send back only what the server lacks. */
  stateVector: Uint8Array;
};

export type YUpdateRequest = {
  noteId: string;
  update: Uint8Array;
};

export type YUpdatePayload = {
  noteId: string;
  update: Uint8Array;
};

export type AckResult<T = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; resync?: boolean };

/** Who last changed a note's password, and how (shown on the lock screen). */
export type PasswordChangeInfo = { by: string; at: string; how: "changed" | "reset" | "protected" | "taken-over" };

export type JoinResult =
  | { ok: true; status: "open"; note: NoteSnapshot }
  | { ok: true; status: "locked"; change?: PasswordChangeInfo | null }
  | { ok: false; error: string; unavailable?: boolean; removed?: boolean };

export type UnlockResult = AckResult<{ token: string; note: NoteSnapshot }>;

export type LockStateEvent = { noteId: string; locked: boolean; relockMinutes: number | null };
export type LockedEvent = { noteId: string; reason?: "password-set" | "expired"; change?: PasswordChangeInfo | null };
export type SetPasswordResult =
  | { ok: true; token: string; recoveryCode?: string }
  | { ok: false; error: string; notOwner?: boolean };
/** "Forgot password?": a new password set with the recovery code (or from the owner's device). */
/** recoveryCode only when the note's owner reset it; someone else's reset uses up the code. */
export type RecoverResult = AckResult<{ token: string; note: NoteSnapshot; recoveryCode?: string; byOwner: boolean }>;
export type UpdateResult = AckResult;
