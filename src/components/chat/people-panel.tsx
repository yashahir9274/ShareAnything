"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Avatar, AvatarStack } from "./avatars";
import type { AwayUser, ChatUser } from "@/lib/chat";

/* A clock that ticks every 30 seconds, so "5 min ago" stays right without re-rendering every second. */
let now = Date.now();
const listeners = new Set<() => void>();
let ticker: ReturnType<typeof setInterval> | undefined;
function subscribeNow(onChange: () => void) {
  listeners.add(onChange);
  ticker ??= setInterval(() => {
    now = Date.now();
    listeners.forEach((listener) => listener());
  }, 30_000);
  return () => {
    listeners.delete(onChange);
    if (!listeners.size && ticker) {
      clearInterval(ticker);
      ticker = undefined;
    }
  };
}
export function useNow() {
  return useSyncExternalStore(subscribeNow, () => now, () => 0);
}

/** "just now", "5 min ago", "2 h ago", "yesterday", "3 days ago", "12 Nov". */
export function lastSeenLabel(iso: string, nowMs: number) {
  const then = Date.parse(iso);
  if (!nowMs || !Number.isFinite(then)) return "";
  const minutes = Math.floor((nowMs - then) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(then).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function BellIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10 20a2 2 0 0 0 4 0" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

/**
 * "2 online · 2 away" in the Chat header. Opens a list of who's here now, and who was here
 * recently with when they were last seen and whether they still get notifications —
 * phones close the live connection when the app is in the background, so people go "away"
 * the moment they switch apps, but push still reaches them.
 */
export function PeoplePanel({ online, away, meId }: { online: ChatUser[]; away: AwayUser[]; meId?: string }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const nowMs = useNow();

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

  // You first, then everyone else online.
  const here = [...online].sort((a, b) => Number(b.id === meId) - Number(a.id === meId));

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Who's here"
        className="inline-flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-2 text-xs text-ink-muted transition hover:bg-surface"
      >
        <AvatarStack users={online} max={3} />
        <span className="truncate">
          <span className="text-teal">{online.length} online</span>
          {away.length ? <span> · {away.length} away</span> : null}
        </span>
        <svg viewBox="0 0 24 24" className={`h-3 w-3 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label="People in this note"
          className="absolute left-0 top-full z-30 mt-2 max-h-[60dvh] w-[min(18rem,calc(100vw-2.5rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-2 shadow-[0_18px_48px_rgba(11,20,32,0.2)] animate-fade-up"
        >
          <p className="px-2 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Online now</p>
          {here.map((user) => (
            <div key={user.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
              <Avatar user={user} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm text-ink">
                {user.name}
                {user.id === meId ? <span className="ml-1 text-ink-muted">(you)</span> : null}
              </span>
              <span className="h-2 w-2 shrink-0 rounded-full bg-teal" aria-label="online" />
            </div>
          ))}

          {away.length ? (
            <>
              <p className="px-2 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Away</p>
              {away.map(({ user, lastSeen, notified }) => (
                <div key={user.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                  <span className="opacity-60">
                    <Avatar user={user} size="sm" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">
                      {user.name}
                      {user.id === meId ? <span className="ml-1 text-ink-muted">(you, another device)</span> : null}
                    </span>
                    <span className="block text-[11px] text-ink-muted">Last seen {lastSeenLabel(lastSeen, nowMs)}</span>
                  </span>
                  <span
                    className={`flex shrink-0 items-center gap-1 text-[11px] ${notified ? "text-teal" : "text-ink-muted"}`}
                    title={notified ? "Gets a notification for new messages" : "Notifications are off for them"}
                  >
                    <BellIcon off={!notified} />
                    {notified ? "Notified" : "Off"}
                  </span>
                </div>
              ))}
            </>
          ) : null}

          <p className="px-2 pb-1 pt-2 text-[11px] leading-4 text-ink-muted">
            Phones go away as soon as the app is in the background. People with notifications on still hear about new messages.
          </p>
        </div>
      ) : null}
    </div>
  );
}
