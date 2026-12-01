"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LogoMark } from "@/components/logo";
import { InstallInstructions } from "@/components/install-app";
import { requestNewNoteId } from "@/lib/new-note";
import { isValidNoteId } from "@/lib/note-types";
import { forgetNote, useInstallState, useOrigin, useRecentNotes } from "@/lib/install";
import { setIdentityName, useIdentity } from "@/lib/identity";
import { getSocket } from "@/lib/socket";

/**
 * The start screen. Phones and the installed app land here (the server sends "/" on a
 * computer straight to a new note): type a note's name to open it, start a new one,
 * or pick a recent note. Your name is set here once and used in every note.
 */

/** "team-plans", "/team-plans" or a full link → "team-plans". */
function noteIdFrom(input: string): string | null {
  let value = input.trim();
  if (!value) return null;
  try {
    if (/^https?:\/\//i.test(value)) value = new URL(value).pathname;
  } catch {
    return null;
  }
  value = value.replace(/^\/+/, "").split(/[/?#]/)[0];
  try {
    value = decodeURIComponent(value);
  } catch {
    return null;
  }
  return isValidNoteId(value) ? value : null;
}

function ago(at: number) {
  const minutes = Math.floor((Date.now() - at) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

async function nameProblem(name: string): Promise<string | null> {
  try {
    const result = (await getSocket().timeout(6000).emitWithAck("name:check", { name })) as { ok: boolean; error?: string };
    return result.ok ? null : (result.error ?? "That name isn’t allowed.");
  } catch {
    return null; // offline: the chat checks again when you send
  }
}

export default function StartScreen() {
  const router = useRouter();
  const identity = useIdentity();
  const recent = useRecentNotes();
  const { platform, installed, canPrompt } = useInstallState();
  const inputRef = useRef<HTMLInputElement>(null);
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const host = useOrigin().replace(/^https?:\/\//, "");
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [nameError, setNameError] = useState("");

  function open(event: FormEvent) {
    event.preventDefault();
    const id = noteIdFrom(address);
    if (!id) {
      setError(address.trim() ? "Use letters, numbers, - or _ (up to 64), like team-plans." : "Type a note’s name to open it.");
      inputRef.current?.focus();
      return;
    }
    setError("");
    setBusy(true);
    router.push(`/${id}`);
  }

  async function startNew() {
    setBusy(true);
    try {
      router.push(`/${await requestNewNoteId()}`);
    } catch {
      setBusy(false);
      setError("Couldn’t start a new note. Check your connection and try again.");
    }
  }

  async function saveName(event: FormEvent) {
    event.preventDefault();
    if (!nameDraft.trim()) {
      setNameError("Enter a name.");
      return;
    }
    const problem = await nameProblem(nameDraft);
    if (problem) {
      setNameError(problem);
      return;
    }
    if (setIdentityName(nameDraft)) {
      setNameError("");
      setEditingName(false);
    }
  }

  const askName = identity && (!identity.named || editingName);

  return (
    <div className="atmosphere min-h-dvh px-4 pb-10 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6">
      <div className="mx-auto w-full max-w-md">
        <header className="flex items-center gap-2.5 py-2">
          <LogoMark className="h-10 w-10" />
          <span className="font-display text-[1.5rem] leading-none tracking-tight text-ink">ShareAnything</span>
        </header>

        <main className="mt-6 space-y-4">
          <section className="editor-shell paper-grain rounded-[28px] border border-line bg-paper-elevated p-5 sm:p-6">
            <h1 className="font-display text-[1.9rem] leading-tight text-ink">Open a note</h1>
            <p className="mt-1.5 text-sm leading-6 text-ink-muted">Type the name from its link. A name nobody has used yet starts an empty note there.</p>
            <form onSubmit={open} className="mt-4" noValidate>
              <label htmlFor="note-address" className="sr-only">Note name</label>
              <div className="flex items-stretch overflow-hidden rounded-2xl border border-line bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20">
                <span className="flex max-w-[45%] shrink items-center truncate pl-3.5 text-sm text-ink-muted" aria-hidden>
                  {host}/
                </span>
                <input
                  ref={inputRef}
                  id="note-address"
                  value={address}
                  onChange={(event) => {
                    setAddress(event.target.value);
                    if (error) setError("");
                  }}
                  placeholder="note-name"
                  autoCapitalize="none"
                  autoCorrect="off"
                  autoComplete="off"
                  spellCheck={false}
                  enterKeyHint="go"
                  inputMode="url"
                  className="min-w-0 flex-1 bg-transparent py-3 pr-2 text-base text-ink outline-none placeholder:text-ink-muted/60"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="m-1.5 shrink-0 rounded-xl bg-strong px-4 text-sm font-semibold text-on-strong transition hover:bg-strong/90 disabled:opacity-60"
                >
                  Open
                </button>
              </div>
              <p role="alert" className="mt-2 min-h-[1.25rem] text-sm text-danger">{error}</p>
            </form>
            <button
              type="button"
              onClick={() => void startNew()}
              disabled={busy}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-[0.95rem] font-semibold text-white transition hover:brightness-105 disabled:opacity-60"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <path d="M12 5v14M5 12h14" />
              </svg>
              New note
            </button>
          </section>

          {recent.length ? (
            <section className="rounded-[24px] border border-line bg-surface/80 p-2" aria-labelledby="recent-title">
              <h2 id="recent-title" className="px-3 pb-1 pt-2 text-sm font-semibold text-ink-muted">Recent notes</h2>
              <ul>
                {recent.map((note) => (
                  <li key={note.id} className="group flex items-center gap-1 rounded-2xl transition hover:bg-paper">
                    <button type="button" onClick={() => router.push(`/${note.id}`)} className="min-w-0 flex-1 px-3 py-2.5 text-left">
                      <span className={`block truncate text-[0.95rem] font-medium ${note.title ? "text-ink" : "text-ink-muted"}`}>{note.title || "Untitled"}</span>
                      <span className="mt-0.5 flex gap-2 text-xs text-ink-muted">
                        <span className="truncate font-mono">/{note.id}</span>
                        <span className="shrink-0">{ago(note.at)}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => forgetNote(note.id)}
                      aria-label={`Remove /${note.id} from recent notes`}
                      title="Remove from this list"
                      className="mr-1 grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-muted transition hover:bg-ink/5 hover:text-ink"
                    >
                      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                        <path d="M6 6l12 12M18 6L6 18" />
                      </svg>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {identity ? (
            <section className="rounded-[24px] border border-line bg-surface/80 p-4" aria-labelledby="name-title">
              <h2 id="name-title" className="text-sm font-semibold text-ink-muted">Your name</h2>
              {askName ? (
                <form onSubmit={(event) => void saveName(event)} className="mt-2">
                  <p className="mb-2 text-sm leading-6 text-ink-muted">People see it in chat. It’s remembered on this device for every note.</p>
                  <div className="flex gap-2">
                    <input
                      value={nameDraft}
                      onChange={(event) => {
                        setNameDraft(event.target.value);
                        if (nameError) setNameError("");
                      }}
                      placeholder="Your name"
                      aria-label="Your name"
                      maxLength={40}
                      autoComplete="nickname"
                      enterKeyHint="done"
                      className="min-w-0 flex-1 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-base text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
                    />
                    <button type="submit" className="shrink-0 rounded-full bg-strong px-4 text-sm font-semibold text-on-strong transition hover:bg-strong/90">
                      Save
                    </button>
                  </div>
                  {nameError ? <p role="alert" className="mt-2 text-sm text-danger">{nameError}</p> : null}
                  {identity.named ? (
                    <button type="button" onClick={() => setEditingName(false)} className="mt-2 text-sm text-ink-muted hover:text-ink">
                      Cancel
                    </button>
                  ) : null}
                </form>
              ) : (
                <div className="mt-2 flex items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: identity.color }} aria-hidden>
                    {identity.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[0.95rem] font-medium text-ink">{identity.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setNameDraft(identity.name);
                      setEditingName(true);
                    }}
                    className="shrink-0 rounded-full border border-line px-3.5 py-1.5 text-sm font-medium text-ink transition hover:bg-paper"
                  >
                    Change
                  </button>
                </div>
              )}
            </section>
          ) : null}

          {!installed ? (
            <section className="rounded-[24px] border border-line bg-surface/80 p-4" aria-labelledby="install-title">
              <h2 id="install-title" className="mb-3 text-sm font-semibold text-ink-muted">
                {platform === "desktop" ? "Get the app on your phone" : "Get the app"}
              </h2>
              <InstallInstructions platform={platform} canPrompt={canPrompt} compact />
            </section>
          ) : null}
        </main>
      </div>
    </div>
  );
}
