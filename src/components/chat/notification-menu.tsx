"use client";

import { useEffect, useRef, useState } from "react";
import { useDialogs } from "@/components/dialogs";
import {
  allowNotificationsHint,
  disableNotifications,
  enableNotifications,
  runNotificationChecks,
  sendTestNotification,
  setNotifyPrefs,
  useNotifyPrefs,
  useNotifyState,
  type NotifyCheck,
  type ServerPushStatus,
} from "@/lib/notifications";
import { getSocket } from "@/lib/socket";

function BellIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10 20a2 2 0 0 0 4 0" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

function CheckMark({ status }: { status: NotifyCheck["status"] }) {
  const styles = {
    ok: "bg-teal-soft text-teal",
    bad: "bg-danger/10 text-danger",
    warn: "bg-amber-500/15 text-amber-600",
    skip: "bg-ink/5 text-ink-muted",
  }[status];
  return (
    <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full ${styles}`} aria-hidden>
      <svg viewBox="0 0 24 24" className="h-2.5 w-2.5" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        {status === "ok" ? <path d="M5 12l5 5 9-10" /> : status === "bad" ? <path d="M6 6l12 12M18 6L6 18" /> : status === "warn" ? <path d="M12 6v7M12 18h.01" /> : <path d="M6 12h12" />}
      </svg>
    </span>
  );
}

const STATUS_WORD: Record<NotifyCheck["status"], string> = { ok: "Passed", bad: "Problem", warn: "Check", skip: "Not yet" };

const TIPS = [
  "Windows: turn off Do not disturb / Focus (Settings → System → Notifications) and allow your browser there.",
  "Mac: allow your browser in System Settings → Notifications, and turn off Focus.",
  "Chrome/Edge must be running to receive them — enable “Continue running background apps when closed”.",
  "Brave: turn on “Use Google services for push messaging” in brave://settings/privacy.",
  "iPhone/iPad: Add to Home Screen, open it from there, then allow notifications.",
  "Notifications are per note — turn them on in each note you want to hear from.",
];

/**
 * The bell in the top header (notifications cover every tab: chat, files and document edits). Off → asks permission and turns on. On / blocked → a small panel with
 * status, a real test notification, troubleshooting tips and "turn off".
 */
export function NotificationMenu({ noteId, userId }: { noteId: string; userId?: string }) {
  const state = useNotifyState();
  const prefs = useNotifyPrefs(noteId);
  const { notify } = useDialogs();
  const [open, setOpen] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState("");
  const [checking, setChecking] = useState(false);
  const [asking, setAsking] = useState(false);
  const [checks, setChecks] = useState<NotifyCheck[] | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: PointerEvent) {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (state === "unsupported") return null;

  async function turnOn() {
    setAsking(true);
    setResult("");
    const outcome = await enableNotifications().catch(() => "dismissed" as const);
    setAsking(false);
    if (outcome === "on") {
      notify("Notifications are on");
      setResult("Notifications are on. Send a test to check they arrive.");
    } else if (outcome === "dismissed") {
      setResult(`The browser didn’t ask (or the question was closed). ${allowNotificationsHint()}`);
    } else if (outcome === "blocked") {
      setResult(allowNotificationsHint());
    } else if (outcome === "insecure") {
      setResult("Notifications only work on a secure https:// address.");
    }
  }

  async function test() {
    if (!userId) return;
    setTesting(true);
    setResult("");
    const outcome = await sendTestNotification(() =>
      getSocket()
        .timeout(8000)
        .emitWithAck("push:test", { noteId, userId }) as Promise<{ ok: boolean; devices?: number; error?: string }>,
    );
    setTesting(false);
    setResult(outcome.message);
  }

  async function check() {
    setChecking(true);
    setChecks(null);
    const found = await runNotificationChecks((endpoint) =>
      userId
        ? (getSocket().timeout(8000).emitWithAck("push:status", { noteId, userId, endpoint }) as Promise<ServerPushStatus>)
        : Promise.resolve({ ok: false, error: "Set your name in Chat first." }),
    ).catch(() => [{ label: "Check", status: "bad" as const, detail: "The check couldn’t run. Reload and try again." }]);
    setChecks(found);
    setChecking(false);
  }

  const on = state === "on";
  const install = state === "install";
  const blocked = state === "blocked" || state === "insecure";
  // Starts with the button's visible words ("Notify me", "On", "Blocked") so voice control can find it by them.
  const label = on ? "Notifications on" : blocked ? "Notifications blocked" : "Notify me: turn on notifications";

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        title={label}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full border px-3 text-sm font-medium transition ${
          on
            ? "border-teal/30 bg-teal-soft text-teal"
            : blocked
              ? "border-danger/30 bg-surface/85 text-danger"
              : "border-line bg-surface/85 text-ink hover:border-ink/20 hover:bg-surface"
        }`}
      >
        <BellIcon off={!on} />
        <span className="hidden sm:inline">{on ? "On" : blocked ? "Blocked" : "Notify me"}</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="Notifications"
          className="fixed inset-x-3 top-[4.5rem] z-30 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[20rem] rounded-2xl border border-line bg-surface p-3 text-left shadow-[0_18px_48px_rgba(11,20,32,0.2)] animate-fade-up"
        >
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <span className={`h-2 w-2 rounded-full ${on ? "bg-teal" : install ? "bg-amber-500" : blocked ? "bg-danger" : "bg-ink-muted"}`} />
            {on ? "Notifications are on for this device" : install ? "Add ShareAnything to your Home Screen" : blocked ? "Notifications are blocked" : "Notifications are off"}
          </p>
          <p className="mt-1 text-xs leading-5 text-ink-muted">
            {on
              ? "Even with the app closed. Choose what’s worth a notification in this note:"
              : install
                ? "iPhone and iPad only allow notifications in the Home Screen app. Tap Share (the square with an arrow) → Add to Home Screen, open ShareAnything from that icon, then tap this bell."
              : state === "off"
                ? "Get told about new messages, @mentions, replies and files in this note when you’re not looking, even with the app closed."
              : state === "insecure"
                ? "Notifications only work on a secure https:// address."
                : allowNotificationsHint()}
          </p>

          {on ? (
            <fieldset className="mt-2.5 space-y-1.5 rounded-xl border border-line bg-paper p-2.5">
              <legend className="sr-only">Notify me about</legend>
              {(
                [
                  ["mentions", "Mentions and replies only", "When someone @mentions you, @everyone, or replies to you."],
                  ["all", "Every message", "Every new chat message in this note."],
                ] as const
              ).map(([value, label, hint]) => (
                <label key={value} className="flex cursor-pointer gap-2.5 rounded-lg px-1 py-0.5">
                  <input
                    type="radio"
                    name={`notify-messages-${noteId}`}
                    checked={prefs.messages === value}
                    onChange={() => setNotifyPrefs(noteId, { ...prefs, messages: value })}
                    className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                  />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-ink">{label}</span>
                    <span className="block text-[11px] leading-4 text-ink-muted">{hint}</span>
                  </span>
                </label>
              ))}
              <label className="flex cursor-pointer gap-2.5 border-t border-line px-1 pt-2">
                <input
                  type="checkbox"
                  checked={prefs.files}
                  onChange={(event) => setNotifyPrefs(noteId, { ...prefs, files: event.target.checked })}
                  className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent)]"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-ink">Files added or removed</span>
                  <span className="block text-[11px] leading-4 text-ink-muted">Images, videos and other files in Files.</span>
                </span>
              </label>
            </fieldset>
          ) : null}
          {state === "off" ? (
            <button
              type="button"
              onClick={() => void turnOn()}
              disabled={asking}
              className="mt-3 w-full rounded-full bg-accent px-3 py-2.5 text-sm font-semibold text-on-accent transition hover:brightness-105 disabled:opacity-60"
            >
              {asking ? "Waiting for your answer…" : "Turn on notifications"}
            </button>
          ) : null}
          {on ? (
            <button
              type="button"
              onClick={() => void test()}
              disabled={testing || !userId}
              className="mt-3 w-full rounded-full bg-strong px-3 py-2 text-xs font-semibold text-on-strong transition hover:opacity-90 disabled:opacity-50"
            >
              {testing ? "Sending…" : "Send test notification"}
            </button>
          ) : null}
          {result ? <p className="mt-2 text-xs leading-5 text-ink">{result}</p> : null}

          <button
            type="button"
            onClick={() => void check()}
            disabled={checking}
            className="mt-2 w-full rounded-full border border-line px-3 py-2 text-xs font-semibold text-ink transition hover:bg-paper disabled:opacity-50"
          >
            {checking ? "Checking…" : checks ? "Check again" : "Check notifications"}
          </button>
          {checks ? (
            <ol className="mt-2 max-h-[45dvh] space-y-2 overflow-auto rounded-xl border border-line bg-paper p-2.5" aria-label="Notification checks">
              {checks.map((item) => (
                <li key={item.label} className="flex gap-2">
                  <CheckMark status={item.status} />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink">
                      {item.label}
                      <span className="sr-only"> — {STATUS_WORD[item.status]}</span>
                    </p>
                    <p className="text-[11px] leading-4 text-ink-muted [overflow-wrap:anywhere]">{item.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          ) : null}

          <details className="mt-3 rounded-xl border border-line bg-paper px-3 py-2">
            <summary className="cursor-pointer text-xs font-semibold text-ink">Not getting them? Check these</summary>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 text-[11px] leading-4 text-ink-muted">
              {TIPS.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </details>

          {on ? (
            <button
              type="button"
              onClick={() => {
                disableNotifications();
                setOpen(false);
                notify("Notifications turned off");
              }}
              className="mt-2 w-full rounded-full px-3 py-2 text-xs font-medium text-danger transition hover:bg-danger/10"
            >
              Turn off notifications
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
