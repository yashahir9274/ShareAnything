/** What the server sends in a Web Push message. Never contains message text. */
export type PushPayload = {
  title: string;
  body: string;
  /** Notifications with the same tag replace each other (but still alert). */
  tag: string;
  /** Opened when the notification is clicked. */
  url: string;
  /** Push-service collapse key: an undelivered message is replaced by a newer one. */
  topic: string;
};

/**
 * What one device wants to hear about in one note. Mentions, replies and @everyone always come
 * through; every other message only with "all"; files added or removed only with files on.
 */
export type NotifyPrefs = { messages: "all" | "mentions"; files: boolean };
export const DEFAULT_NOTIFY_PREFS: NotifyPrefs = { messages: "mentions", files: false };

/** Why a push is being sent (checked against NotifyPrefs). "always": tests and password alerts. */
export type PushReason = "mention" | "message" | "file" | "always";

export function cleanNotifyPrefs(input: unknown): NotifyPrefs | null {
  if (!input || typeof input !== "object") return null;
  const { messages, files } = input as { messages?: unknown; files?: unknown };
  if (messages !== "all" && messages !== "mentions") return null;
  return { messages, files: files === true };
}

export function wantsPush(prefs: NotifyPrefs | undefined, reason: PushReason) {
  const p = prefs ?? DEFAULT_NOTIFY_PREFS;
  if (reason === "always" || reason === "mention") return true;
  if (reason === "message") return p.messages === "all";
  return p.files;
}
