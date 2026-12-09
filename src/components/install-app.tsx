"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Modal } from "@/components/media/modal";
import { APP_START_PATH, promptInstall, useInstallState, useOrigin, type Platform } from "@/lib/install";

function PhoneIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
      <path d="M11 18.5h2" />
    </svg>
  );
}

/** Safari's Share icon: a square with an arrow out of the top. */
function ShareGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-[1.15em] w-[1.15em] -translate-y-px text-[#0a84ff]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1" />
    </svg>
  );
}

/** "Add to Home Screen" icon: a plus in a rounded square. */
function AddGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-[1.15em] w-[1.15em] -translate-y-px" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Add to Home Screen">
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function Steps({ items }: { items: ReactNode[] }) {
  return (
    <ol className="space-y-2.5">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-sm leading-6 text-ink">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink/[0.06] text-xs font-semibold text-ink-muted">{index + 1}</span>
          <span className="min-w-0">{item}</span>
        </li>
      ))}
    </ol>
  );
}

function useQr(url: string) {
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    import("qrcode")
      .then((QRCode) => QRCode.toDataURL(url, { margin: 1, width: 400, color: { dark: "#0b1420", light: "#ffffff" } }))
      .then((data) => {
        if (!cancelled) setQr(data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [url]);
  return qr;
}

const IPHONE_NOTE = "On iPhone, notifications only work in the app, and the app keeps its own name and notes list, so set your name once when you first open it.";

/** What to do on this device to get the app. */
export function InstallInstructions({ platform, canPrompt, compact = false }: { platform: Platform; canPrompt: boolean; compact?: boolean }) {
  const appUrl = `${useOrigin()}${APP_START_PATH}`;
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState("");
  const qr = useQr(appUrl);

  async function install() {
    const accepted = await promptInstall().catch(() => false);
    setResult(accepted ? "Installed. Open ShareAnything from your home screen or app list." : "Not installed. You can try again any time.");
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  }

  const installButton = canPrompt ? (
    <button
      type="button"
      onClick={() => void install()}
      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent transition hover:brightness-105"
    >
      <PhoneIcon /> Install app
    </button>
  ) : null;

  if (platform === "desktop") {
    return (
      <div className="space-y-4">
        <div className={`flex ${compact ? "flex-col items-center text-center" : "flex-col items-center text-center sm:flex-row sm:items-center sm:text-left"} gap-4`}>
          <div className="shrink-0 rounded-2xl border border-line bg-white p-2.5">
            {qr ? (
              // eslint-disable-next-line @next/next/no-img-element -- generated data URL
              <img src={qr} alt="QR code that opens ShareAnything on your phone" className="h-40 w-40" />
            ) : (
              <div className="h-40 w-40 animate-soft-pulse rounded-xl bg-paper" />
            )}
          </div>
          <div className="min-w-0 space-y-2">
            <p className="text-sm font-semibold text-ink">Scan with your phone’s camera</p>
            <p className="text-sm leading-6 text-ink-muted">
              It opens ShareAnything on your phone with the steps to add it to your home screen. Works on iPhone and Android.
            </p>
            <button type="button" onClick={() => void copy()} className="text-sm font-medium text-accent-text underline-offset-4 hover:underline">
              {copied ? "Link copied" : "Copy the link instead"}
            </button>
          </div>
        </div>
        {canPrompt ? (
          <div className="border-t border-line pt-4">
            <p className="mb-2 text-sm text-ink-muted">Or install it on this computer:</p>
            {installButton}
          </div>
        ) : null}
        {result ? <p className="text-sm text-ink">{result}</p> : null}
      </div>
    );
  }

  if (platform === "android") {
    return (
      <div className="space-y-4">
        {installButton ?? (
          <Steps
            items={[
              <>Tap the <b>⋮</b> menu in the top corner of Chrome.</>,
              <>Tap <b>Install app</b> (or <b>Add to Home screen</b>).</>,
              <>Open <b>ShareAnything</b> from your home screen.</>,
            ]}
          />
        )}
        {result ? <p className="text-sm text-ink">{result}</p> : null}
        <p className="text-xs leading-5 text-ink-muted">The app opens a start screen where you type a note’s name, start a new one, or pick a recent note.</p>
      </div>
    );
  }

  if (platform === "ios-inapp") {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-ink">
          This is the built-in browser of another app, which can’t add ShareAnything to your Home Screen. Open this page in <b>Safari</b> first:
        </p>
        <Steps
          items={[
            <>Tap <b>•••</b> or the compass icon, then <b>Open in Safari</b> (or <b>Open in browser</b>).</>,
            <>Or copy the link and paste it into Safari.</>,
          ]}
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex h-11 w-full items-center justify-center rounded-full bg-strong px-5 text-sm font-semibold text-on-strong transition hover:bg-strong/90"
        >
          {copied ? "Link copied" : "Copy link"}
        </button>
      </div>
    );
  }

  // iPhone / iPad
  return (
    <div className="space-y-4">
      <Steps
        items={
          platform === "ios-safari"
            ? [
                <>Tap <ShareGlyph /> <b>Share</b> in Safari’s toolbar (bottom of the screen, or next to the address).</>,
                <>Scroll down and tap <AddGlyph /> <b>Add to Home Screen</b>.</>,
                <>Tap <b>Add</b>, then open <b>ShareAnything</b> from your Home Screen.</>,
              ]
            : [
                <>Tap <ShareGlyph /> <b>Share</b> (in Chrome it’s in the address bar or the <b>•••</b> menu).</>,
                <>Tap <AddGlyph /> <b>Add to Home Screen</b>. Don’t see it? Open this page in Safari and do it there.</>,
                <>Tap <b>Add</b>, then open <b>ShareAnything</b> from your Home Screen.</>,
              ]
        }
      />
      <p className="rounded-xl bg-ink/[0.04] px-3 py-2.5 text-xs leading-5 text-ink-muted">{IPHONE_NOTE}</p>
    </div>
  );
}

/** The "App" button in a note's header, with the install dialog. Hidden inside the installed app. */
export function InstallAppButton() {
  const { platform, installed, canPrompt } = useInstallState();
  const [open, setOpen] = useState(false);
  if (installed) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Get the ShareAnything app"
        aria-label="Get the app"
        className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface/85 px-3 text-sm font-medium text-ink transition hover:border-ink/20 hover:bg-surface"
      >
        <PhoneIcon />
        <span className="hidden lg:inline">App</span>
      </button>
      {open ? (
        <Modal title={platform === "desktop" ? "Get ShareAnything on your phone" : "Add ShareAnything to your home screen"} onClose={() => setOpen(false)} size="sm">
          <div className="p-5 sm:p-6">
            <InstallInstructions platform={platform} canPrompt={canPrompt} />
          </div>
        </Modal>
      ) : null}
    </>
  );
}
