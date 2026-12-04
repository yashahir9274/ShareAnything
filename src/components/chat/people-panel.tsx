"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useDialogs } from "@/components/dialogs";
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

function BellIcon({ off = false }: { off?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9" />
      <path d="M10 20a2 2 0 0 0 4 0" />
      {off ? <path d="M4 4l16 16" /> : null}
    </svg>
  );
}

/** A bell (gets notifications) or a crossed-out bell (doesn't); hover or tap-and-hold says which. */
function NotifyMark({ on, name }: { on: boolean; name: string }) {
  const label = on ? `${name} gets notifications when someone writes here` : `${name} has notifications off`;
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`grid h-7 w-7 shrink-0 cursor-help place-items-center rounded-full ${on ? "text-teal" : "text-ink-muted/60"}`}
    >
      <BellIcon off={!on} />
    </span>
  );
}

export type Ownership = {
  ownerId: string | null;
  /** The note has a password (only then does it have an owner). */
  protectedNote: boolean;
  isOwner: boolean;
  onMakeOwner: (user: ChatUser) => Promise<string | null>;
};

function OwnerTag() {
  return <span className="ml-1.5 rounded-full bg-accent/10 px-1.5 py-px text-[10px] font-semibold text-accent">Owner</span>;
}

/** The owner's "make them the owner" button on someone else's row. */
function MakeOwnerButton({ user, onMakeOwner }: { user: ChatUser; onMakeOwner: (user: ChatUser) => Promise<string | null> }) {
  const dialogs = useDialogs();
  return (
    <button
      type="button"
      title={`Make ${user.name} the owner`}
      aria-label={`Make ${user.name} the owner`}
      onClick={async () => {
        const ok = await dialogs.confirm({
          title: `Make ${user.name} the owner?`,
          message: `${user.name} will manage the password, private groups and chat settings. You won’t any more, and your recovery code stops working.`,
          confirmLabel: "Make owner",
        });
        if (!ok) return;
        const problem = await onMakeOwner(user);
        if (problem) dialogs.notify(problem, "error");
        else dialogs.notify(`${user.name} is the owner now`);
      }}
      className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-ink-muted transition hover:bg-paper hover:text-accent"
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" />
      </svg>
    </button>
  );
}

/** One line at the bottom: who owns the note, or how to become its owner. */
function OwnerNote({ ownership, ownerName }: { ownership: Ownership; ownerName: string | null }) {
  const text = !ownership.protectedNote
    ? "No owner yet. Whoever protects this note with a password becomes its owner and can make private groups."
    : ownership.isOwner
      ? "You’re the owner: you manage the password, private groups and chat settings. Tap the crown to hand it over."
      : `${ownerName ?? "Whoever protected this note"} is the owner.`;
  return <p className="mx-2 mt-2 border-t border-line pt-2 text-[11px] leading-4 text-ink-muted">{text}</p>;
}

/**
 * "4 here" in the Chat header. Opens one simple list: who's here now, and who was here
 * recently ("Left 5 min ago"), with a bell or crossed-out bell for whether they get notifications.
 */
export function PeoplePanel({ online, away, meId, ownership }: { online: ChatUser[]; away: AwayUser[]; meId?: string; ownership?: Ownership }) {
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

  // You first, then everyone else here.
  const here = [...online].sort((a, b) => Number(b.id === meId) - Number(a.id === meId));
  const isOwnerRow = (id: string) => Boolean(ownership?.protectedNote && ownership.ownerId === id);
  const canHandOver = (id: string) => Boolean(ownership?.isOwner && id !== meId && !isOwnerRow(id));
  const ownerName = ownership?.ownerId
    ? (online.find((u) => u.id === ownership.ownerId)?.name ?? away.find((a) => a.user.id === ownership.ownerId)?.user.name ?? null)
    : null;

  return (
    <div ref={wrapRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="dialog"
        title="Who’s in this note"
        className="inline-flex min-w-0 items-center gap-2 rounded-full py-1 pl-1 pr-2 text-xs text-ink-muted transition hover:bg-surface"
      >
        <AvatarStack users={online} max={3} />
        <span className="truncate text-teal">{online.length} here</span>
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
          <p className="px-2 pb-1 pt-1 text-xs font-semibold text-ink-muted">Here now</p>
          {here.map((user) => (
            <div key={user.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
              <Avatar user={user} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-ink">
                  {user.name}
                  {user.id === meId ? <span className="ml-1 text-ink-muted">(you)</span> : null}
                  {isOwnerRow(user.id) ? <OwnerTag /> : null}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-teal">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal" aria-hidden />
                  Here now
                </span>
              </span>
              {ownership && canHandOver(user.id) ? <MakeOwnerButton user={user} onMakeOwner={ownership.onMakeOwner} /> : null}
            </div>
          ))}

          {away.length ? (
            <>
              <p className="px-2 pb-1 pt-3 text-xs font-semibold text-ink-muted">Recently here</p>
              {away.map(({ user, lastSeen, notified }) => (
                <div key={user.id} className="flex items-center gap-2.5 rounded-xl px-2 py-1.5">
                  <span className="opacity-60">
                    <Avatar user={user} size="sm" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">
                      {user.name}
                      {user.id === meId ? <span className="ml-1 text-ink-muted">(you, on another device)</span> : null}
                      {isOwnerRow(user.id) ? <OwnerTag /> : null}
                    </span>
                    <span className="block text-[11px] text-ink-muted">Left {lastSeenLabel(lastSeen, nowMs)}</span>
                  </span>
                  {ownership && canHandOver(user.id) ? <MakeOwnerButton user={user} onMakeOwner={ownership.onMakeOwner} /> : null}
                  <NotifyMark on={Boolean(notified)} name={user.name} />
                </div>
              ))}
            </>
          ) : null}
          {ownership ? <OwnerNote ownership={ownership} ownerName={ownerName} /> : null}
        </div>
      ) : null}
    </div>
  );
}
