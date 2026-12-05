"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { noteIdFrom } from "@/lib/note-address";
import { RESERVED_NOTE_IDS } from "@/lib/note-types";
import { useRecentNotes } from "@/lib/install";

/**
 * The home page's address bar: the note's name is its address. Type a name and press Enter to open
 * (or create) that note; leave it empty to get a new note with a random name.
 */
export function AddressBar({ host }: { host: string }) {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  function open(event: FormEvent) {
    event.preventDefault();
    if (!value.trim()) {
      setBusy(true);
      // /new is answered by the Node server (server/new-note-http.ts), not a Next.js page.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/new");
      return;
    }
    const id = noteIdFrom(value);
    if (!id) {
      const typed = value.trim().replace(/^\/+/, "").toLowerCase();
      setError(
        RESERVED_NOTE_IDS.has(typed)
          ? `“${typed}” is one of the site’s own pages. Try another name, like ${typed}-notes.`
          : "Use letters, numbers, - or _ (up to 64), like team-plans.",
      );
      inputRef.current?.focus();
      return;
    }
    setBusy(true);
    router.push(`/${id}`);
  }

  return (
    <form onSubmit={open} noValidate action="/new">
      <label htmlFor={inputId} className="mb-3 block text-[0.95rem] font-medium text-ink">
        Name your note. Its name is its link.
      </label>
      <div className="address-bar flex flex-col overflow-hidden rounded-[22px] border border-line bg-surface shadow-[0_18px_50px_-30px_rgba(11,20,32,0.45)] focus-within:border-accent focus-within:ring-4 focus-within:ring-accent/15 sm:flex-row sm:items-stretch">
        <div className="flex min-w-0 flex-1 items-baseline px-5 pt-4 font-mono text-[clamp(1.15rem,3.2vw,1.9rem)] sm:py-5">
          <span className="shrink-0 text-ink-muted" aria-hidden>
            {host}/
          </span>
          <input
            ref={inputRef}
            id={inputId}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              if (error) setError("");
            }}
            placeholder="your-note"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="go"
            inputMode="url"
            aria-describedby={`${inputId}-hint`}
            className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-muted/45"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="m-2 h-12 shrink-0 rounded-[16px] bg-strong px-6 text-[0.95rem] font-semibold text-on-strong transition hover:bg-strong/90 disabled:opacity-60 sm:my-auto sm:mr-3"
        >
          {value.trim() ? "Open note" : "Start a note"}
        </button>
      </div>
      <p id={`${inputId}-hint`} className="mt-3 min-h-[1.5rem] text-sm leading-6 text-ink-muted" role={error ? "alert" : undefined}>
        {error ? <span className="text-danger">{error}</span> : "Leave it empty for a random name. A name nobody has used yet starts a new note."}
      </p>
    </form>
  );
}

/** Notes opened on this device, so returning visitors can jump back in. Shows nothing for new visitors. */
export function RecentNotesStrip() {
  const recent = useRecentNotes();
  if (!recent.length) return null;
  return (
    <nav aria-label="Your recent notes" className="mt-6 flex flex-wrap items-center gap-2 text-sm">
      <span className="text-ink-muted">Your recent notes:</span>
      {recent.slice(0, 5).map((note) => (
        <Link key={note.id} href={`/${note.id}`} className="rounded-full border border-line bg-surface/80 px-3 py-1 text-ink transition hover:border-accent">
          {note.title || `/${note.id}`}
        </Link>
      ))}
    </nav>
  );
}
