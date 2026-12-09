"use client";

import { useEffect, useState, type InputHTMLAttributes } from "react";
import { useDialogs } from "@/components/dialogs";
import { Modal } from "@/components/media/modal";
import { SelectMenu, type SelectOption } from "@/components/ui/select-menu";
import { NOTE_LIMITS } from "@/lib/note-types";
import { getIdentity } from "@/lib/identity";
import { getSocket } from "@/lib/socket";
import type { PasswordChange } from "@/lib/use-note-sync";

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
      {open ? null : <path d="m3 3 18 18" />}
    </svg>
  );
}

/** A password field with a show / hide (eye) button. Used for every password in the app. */
export function PasswordInput({
  value,
  onChange,
  className = "",
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "value"> & { value: string; onChange: (value: string) => void }) {
  const [show, setShow] = useState(false);
  return (
    <span className={`flex items-center rounded-2xl border border-line bg-surface transition focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/15 ${className}`}>
      <input
        {...rest}
        type={show ? "text" : "password"}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className="min-w-0 flex-1 bg-transparent px-4 py-3 text-base normal-case tracking-normal text-ink outline-none placeholder:text-ink-muted/70 sm:text-sm"
      />
      <button
        type="button"
        onClick={() => setShow((value) => !value)}
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
        title={show ? "Hide password" : "Show password"}
        className={`mr-1.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl transition hover:bg-paper ${show ? "text-accent" : "text-ink-muted hover:text-ink"}`}
      >
        <EyeIcon open={show} />
      </button>
    </span>
  );
}

/** Shown once after a password is set or reset: the code that lets you reset it if you forget it. */
export function RecoveryCodeView({ code, onDone }: { code: string; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  }
  return (
    <div className="space-y-4 p-5 sm:p-6">
      <p className="text-sm leading-6 text-ink">
        If you forget the password, this code lets you set a new one. Keep it somewhere safe, like your notes app or a password manager. It’s shown only once.
      </p>
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper px-4 py-3">
        <code className="select-all font-mono text-lg font-semibold tracking-[0.12em] text-ink" aria-label="Recovery code">{code}</code>
        <button
          type="button"
          onClick={() => void copy()}
          className="shrink-0 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-ink/20"
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-xs leading-5 text-ink-muted">This device can also reset the password without the code, because it set it.</p>
      <button
        type="button"
        onClick={onDone}
        className="w-full rounded-full bg-strong px-5 py-3 text-sm font-semibold text-on-strong transition hover:bg-strong/90"
      >
        I’ve saved it
      </button>
    </div>
  );
}

const PRESETS: Array<{ label: string; minutes: number | null; group?: string }> = [
  { label: "Never", minutes: null },
  { label: "5 minutes", minutes: 5, group: "Minutes" },
  { label: "10 minutes", minutes: 10, group: "Minutes" },
  { label: "15 minutes", minutes: 15, group: "Minutes" },
  { label: "30 minutes", minutes: 30, group: "Minutes" },
  { label: "45 minutes", minutes: 45, group: "Minutes" },
  { label: "1 hour", minutes: 60, group: "Hours" },
  { label: "2 hours", minutes: 120, group: "Hours" },
  { label: "3 hours", minutes: 180, group: "Hours" },
  { label: "4 hours", minutes: 240, group: "Hours" },
  { label: "6 hours", minutes: 360, group: "Hours" },
  { label: "8 hours", minutes: 480, group: "Hours" },
  { label: "12 hours", minutes: 720, group: "Hours" },
  { label: "1 day", minutes: 1440, group: "Days" },
  { label: "2 days", minutes: 2880, group: "Days" },
  { label: "7 days", minutes: 10080, group: "Days" },
];

const RELOCK_OPTIONS: SelectOption[] = [
  ...PRESETS.map((preset, index) => ({ value: String(index), label: preset.label, group: preset.group })),
  { value: "custom", label: "Custom…", group: "Custom", hint: "Any time up to 30 days" },
];

type Unit = "minutes" | "hours" | "days";
const UNIT_MINUTES: Record<Unit, number> = { minutes: 1, hours: 60, days: 1440 };

/** "1 hour 30 minutes", "2 days" … */
export function describeMinutes(total: number) {
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const parts = [
    days ? `${days} day${days === 1 ? "" : "s"}` : "",
    hours ? `${hours} hour${hours === 1 ? "" : "s"}` : "",
    minutes ? `${minutes} minute${minutes === 1 ? "" : "s"}` : "",
  ].filter(Boolean);
  return parts.join(" ") || "0 minutes";
}

function initialChoice(relock: number | null) {
  const preset = PRESETS.findIndex((p) => p.minutes === relock);
  if (preset >= 0) return { choice: String(preset), amount: "1", unit: "hours" as Unit };
  const minutes = relock ?? 60;
  const unit: Unit = minutes % 1440 === 0 ? "days" : minutes % 60 === 0 ? "hours" : "minutes";
  return { choice: "custom", amount: String(minutes / UNIT_MINUTES[unit]), unit };
}

export function ProtectDialog({
  noteId,
  locked,
  relockMinutes,
  onSave,
  onRemove,
  onClose,
}: {
  noteId: string;
  locked: boolean;
  relockMinutes: number | null;
  /** password undefined = keep the current one. Resolves to an error, or a recovery code for a new password. */
  onSave: (password: string | undefined, relockMinutes: number | null) => Promise<PasswordChange>;
  onRemove: () => Promise<PasswordChange>;
  onClose: () => void;
}) {
  const dialogs = useDialogs();
  const initial = initialChoice(relockMinutes);
  const [password, setPassword] = useState("");
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  // Locked notes: only the device that set the password may change it. null = still checking.
  const [mine, setMine] = useState<boolean | null>(locked ? null : true);
  const [hasRecovery, setHasRecovery] = useState(true);
  const [makingCode, setMakingCode] = useState(false);

  useEffect(() => {
    if (!locked) return;
    let cancelled = false;
    getSocket()
      .timeout(8000)
      .emitWithAck("note:password-owner", { noteId, secret: getIdentity().secret })
      .then((result: { ok: boolean; mine?: boolean; hasRecovery?: boolean }) => {
        if (cancelled) return;
        setMine(result.ok ? Boolean(result.mine) : true);
        setHasRecovery(result.ok ? result.hasRecovery !== false : true);
      })
      .catch(() => {
        if (!cancelled) setMine(true); // can't tell: the server still refuses if it isn't
      });
    return () => {
      cancelled = true;
    };
  }, [locked, noteId]);
  const [choice, setChoice] = useState(initial.choice);
  const [amount, setAmount] = useState(initial.amount);
  const [unit, setUnit] = useState<Unit>(initial.unit);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  function chosenMinutes(): number | null | "invalid" {
    if (choice !== "custom") return PRESETS[Number(choice)].minutes;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) return "invalid";
    const minutes = Math.round(value * UNIT_MINUTES[unit]);
    return minutes >= 1 && minutes <= NOTE_LIMITS.relockMaxMinutes ? minutes : "invalid";
  }

  const minutes = chosenMinutes();

  async function save() {
    const trimmed = password.trim();
    if (!locked && !trimmed) return setError("Choose a password.");
    if (minutes === "invalid") return setError("Pick a time between 1 minute and 30 days.");
    setSaving(true);
    setError("");
    const result = await onSave(trimmed || undefined, minutes);
    setSaving(false);
    if (result.error) setError(result.error);
    else if (result.recoveryCode) setRecoveryCode(result.recoveryCode);
    else onClose();
  }

  async function remove() {
    const ok = await dialogs.confirm({
      title: "Remove protection?",
      message: "Anyone with the link will be able to open this note without a password. You also stop being its owner: whoever protects it next becomes the owner.",
      confirmLabel: "Remove",
      danger: true,
    });
    if (!ok) return;
    const result = await onRemove();
    if (result.error) setError(result.error);
    else onClose();
  }

  async function makeRecoveryCode() {
    if (hasRecovery) {
      const ok = await dialogs.confirm({
        title: "Make a new recovery code?",
        message: "The old code stops working.",
        confirmLabel: "Make new code",
      });
      if (!ok) return;
    }
    setMakingCode(true);
    setError("");
    try {
      const result = (await getSocket()
        .timeout(8000)
        .emitWithAck("note:new-recovery-code", { noteId, secret: getIdentity().secret })) as { ok: boolean; recoveryCode?: string; error?: string };
      if (result.ok && result.recoveryCode) setRecoveryCode(result.recoveryCode);
      else setError(result.error ?? "Couldn’t make a new code.");
    } catch {
      setError("Couldn’t reach the server. Try again.");
    }
    setMakingCode(false);
  }

  if (recoveryCode) {
    return (
      <Modal title="Save your recovery code" size="sm" onClose={onClose}>
        <RecoveryCodeView code={recoveryCode} onDone={onClose} />
      </Modal>
    );
  }

  if (locked && mine === false) {
    return (
      <Modal title="Password protection" size="sm" onClose={onClose}>
        <div className="space-y-4 p-5 sm:p-6">
          <p className="text-sm leading-6 text-ink">
            This note is protected. Only its owner (whoever set the password) can change it, change when it locks again, or remove it.
          </p>
          <p className="text-sm leading-6 text-ink-muted">
            {relockMinutes ? `It locks again ${describeMinutes(relockMinutes)} after unlocking.` : "Once unlocked, it stays open until you close it."}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-full bg-strong px-5 py-3 text-sm font-semibold text-on-strong transition hover:bg-strong/90"
          >
            OK
          </button>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={locked ? "Password protection" : "Protect this note"} size="sm" onClose={onClose}>
      <form
        noValidate
        className="space-y-5 p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="block text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">
          {locked ? "New password" : "Password"}
          <PasswordInput
            data-autofocus
            className="mt-2"
            value={password}
            onChange={(value) => {
              setPassword(value);
              setError("");
            }}
            maxLength={NOTE_LIMITS.passwordMax}
            autoComplete="new-password"
            placeholder={locked ? "Leave blank to keep the current password" : "Anyone with the link will need this"}
          />
        </label>

        <div>
          <p className="block text-xs font-medium uppercase tracking-[0.14em] text-ink-muted">Lock again after</p>
          <div className="mt-2">
            <SelectMenu
              id="relock-choice"
              label="Lock again after"
              options={RELOCK_OPTIONS}
              value={choice}
              onChange={(next) => {
                setChoice(next);
                setError("");
              }}
            />
          </div>
          {choice === "custom" ? (
            <div className="mt-2 flex gap-2">
              <input
                type="number"
                min={1}
                step="any"
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  setError("");
                }}
                aria-label="Custom time"
                className="w-24 rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink outline-none transition focus:border-accent focus:ring-4 focus:ring-accent/15"
              />
              <div role="radiogroup" aria-label="Unit" className="flex flex-1 rounded-2xl border border-line bg-paper p-1">
                {(["minutes", "hours", "days"] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={unit === option}
                    onClick={() => {
                      setUnit(option);
                      setError("");
                    }}
                    className={`flex-1 rounded-xl px-2 text-sm capitalize transition ${
                      unit === option ? "bg-surface font-semibold text-ink shadow-sm" : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
          <p className="mt-2 text-xs leading-5 text-ink-muted">
            {minutes === null
              ? "Once someone unlocks the note, it stays open for them until they close the tab."
              : minutes === "invalid"
                ? "Pick a time between 1 minute and 30 days."
                : `${describeMinutes(minutes)} after unlocking, everyone — including you — has to enter the password again.`}
          </p>
        </div>

        {locked && mine ? (
          <div className={`rounded-2xl border px-4 py-3 ${hasRecovery ? "border-line bg-paper" : "border-amber-500/40 bg-amber-500/10"}`}>
            <p className="text-sm font-medium text-ink">Recovery code</p>
            <p className="mt-0.5 text-xs leading-5 text-ink-muted">
              {hasRecovery
                ? "Lets someone reset the password if it’s forgotten. Lost it? Make a new one."
                : "There’s no working recovery code (it was used, or the note was handed to you). Make one so the password can be reset if it’s forgotten."}
            </p>
            <button
              type="button"
              onClick={() => void makeRecoveryCode()}
              disabled={makingCode}
              className="mt-2 rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink transition hover:border-ink/20 disabled:opacity-50"
            >
              {makingCode ? "Making…" : "New recovery code"}
            </button>
          </div>
        ) : null}

        {!locked ? (
          <p className="text-xs leading-5 text-ink-muted">
            You become this note’s owner: only you can change the password, make private groups and change chat settings. You can hand it over later.
          </p>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {locked ? (
              <button
                type="button"
                onClick={() => void remove()}
                className="rounded-full px-3 py-2.5 text-sm font-medium text-danger transition hover:bg-danger/10"
              >
                Remove protection
              </button>
            ) : null}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:brightness-105 disabled:opacity-50"
            >
              {saving ? "Saving…" : locked ? "Save" : "Protect note"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
