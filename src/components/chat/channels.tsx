"use client";

import { useState } from "react";
import { useDialogs } from "@/components/dialogs";
import { Modal } from "@/components/media/modal";
import { Avatar } from "./avatars";
import { GROUP_LIMITS, type ChatGroup, type ChatSettings, type ChatUser } from "@/lib/chat";

function LockIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span className="grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent tabular-nums" aria-label={`${count} unread`}>
      {count > 99 ? "99+" : count}
    </span>
  );
}

/** A checkbox list of people (the group's members). */
function PeoplePicker({ people, chosen, onToggle }: { people: ChatUser[]; chosen: Set<string>; onToggle: (id: string) => void }) {
  if (!people.length) {
    return <p className="rounded-xl bg-paper px-3 py-2.5 text-sm text-ink-muted">Nobody else has been in this note yet. Share the link, then add them here.</p>;
  }
  return (
    <ul className="max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-line p-1">
      {people.map((user) => (
        <li key={user.id}>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-paper">
            <input type="checkbox" checked={chosen.has(user.id)} onChange={() => onToggle(user.id)} className="h-4 w-4 accent-[var(--accent)]" />
            <Avatar user={user} size="sm" />
            <span className="min-w-0 truncate text-sm text-ink">{user.name}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Make or edit a private group. */
function GroupDialog({
  group,
  people,
  meId,
  onSave,
  onClose,
}: {
  group: ChatGroup | null;
  /** Everyone who could be added (not you). */
  people: ChatUser[];
  meId: string;
  onSave: (name: string, members: ChatUser[], historyForNew: boolean) => Promise<string | null>;
  onClose: () => void;
}) {
  // Members who aren't in the people list any more still show (so nobody is dropped by accident).
  const everyone = [...people];
  for (const member of group?.members ?? []) {
    if (member.id !== meId && !everyone.some((p) => p.id === member.id)) everyone.push(member);
  }
  const [name, setName] = useState(group?.name ?? "");
  const [chosen, setChosen] = useState(() => new Set((group?.members ?? []).map((m) => m.id).filter((id) => id !== meId)));
  const [historyForNew, setHistoryForNew] = useState(group?.historyForNew ?? true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) return setError("Give the group a name.");
    setSaving(true);
    const problem = await onSave(name.trim(), everyone.filter((p) => chosen.has(p.id)), historyForNew);
    setSaving(false);
    if (problem) setError(problem);
    else onClose();
  }

  return (
    <Modal title={group ? "Edit group" : "New private group"} size="sm" onClose={onClose}>
      <form
        className="space-y-4 p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="block">
          <span className="text-sm font-medium text-ink">Name</span>
          <input
            data-autofocus
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            maxLength={GROUP_LIMITS.nameMax}
            placeholder="e.g. Planning"
            className="mt-1.5 w-full rounded-2xl border border-line bg-surface px-4 py-2.5 text-base text-ink outline-none transition focus:border-accent sm:text-sm"
          />
        </label>
        <div>
          <p className="text-sm font-medium text-ink">Members</p>
          <p className="mb-2 text-xs leading-5 text-ink-muted">Only members see this group and its messages. You’re always in it.</p>
          <PeoplePicker
            people={everyone}
            chosen={chosen}
            onToggle={(id) =>
              setChosen((current) => {
                const next = new Set(current);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
              })
            }
          />
        </div>
        <label className="flex cursor-pointer gap-3 rounded-2xl border border-line bg-paper px-3.5 py-3">
          <input type="checkbox" checked={historyForNew} onChange={(event) => setHistoryForNew(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
          <span>
            <span className="block text-sm font-medium text-ink">People added later see earlier messages</span>
            <span className="block text-xs leading-5 text-ink-muted">Off: they only see messages from when they were added.</span>
          </span>
        </label>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:brightness-105 disabled:opacity-50">
            {saving ? "Saving…" : group ? "Save" : "Create group"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** The note owner's chat settings. */
function SettingsDialog({ settings, onSave, onClose }: { settings: ChatSettings; onSave: (value: boolean) => Promise<string | null>; onClose: () => void }) {
  const [value, setValue] = useState(settings.historyForNewcomers);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Modal title="Chat settings" size="sm" onClose={onClose}>
      <div className="space-y-4 p-5 sm:p-6">
        <label className="flex cursor-pointer gap-3 rounded-2xl border border-line bg-paper px-3.5 py-3">
          <input type="checkbox" checked={value} onChange={(event) => setValue(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]" />
          <span>
            <span className="block text-sm font-medium text-ink">New people see earlier messages</span>
            <span className="block text-xs leading-5 text-ink-muted">
              Off: someone opening this note for the first time only sees messages sent after they arrived. People already here keep what they can see.
            </span>
          </span>
        </label>
        <p className="text-xs leading-5 text-ink-muted">Only you can change this, because you’re this note’s owner. Private groups have their own setting.</p>
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-full px-4 py-2.5 text-sm font-medium text-ink-muted transition hover:text-ink">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              const problem = await onSave(value);
              setSaving(false);
              if (problem) setError(problem);
              else onClose();
            }}
            className="rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-on-accent transition hover:brightness-105 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/**
 * The chats in a note: "Everyone" and your private groups, as a row of tabs, with a bar for the
 * open group (who's in it; edit / leave / delete). The note's owner also gets chat settings here.
 */
export function ChatChannels({
  groups,
  channel,
  onChannel,
  unread,
  meId,
  canGroup,
  people,
  isOwner,
  settings,
  onCreate,
  onUpdate,
  onLeave,
  onDelete,
  onSettings,
}: {
  groups: ChatGroup[];
  channel: string | null;
  onChannel: (id: string | null) => void;
  unread: Record<string, number>;
  meId: string | undefined;
  /** You may make groups: you're the note's owner, your name is set, and your id is yours. */
  canGroup: boolean;
  people: ChatUser[];
  isOwner: boolean;
  settings: ChatSettings;
  onCreate: (name: string, members: ChatUser[], historyForNew: boolean) => Promise<string | null>;
  onUpdate: (groupId: string, patch: { name?: string; members?: ChatUser[]; historyForNew?: boolean }) => Promise<string | null>;
  onLeave: (groupId: string) => Promise<string | null>;
  onDelete: (groupId: string) => Promise<string | null>;
  onSettings: (value: boolean) => Promise<string | null>;
}) {
  const dialogs = useDialogs();
  const [editing, setEditing] = useState<ChatGroup | "new" | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const active = groups.find((g) => g.id === channel) ?? null;
  const mine = active && active.owner.id === meId;
  const tab = (selected: boolean) =>
    `inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition ${
      selected ? "bg-strong text-on-strong" : "bg-surface text-ink-muted hover:text-ink"
    }`;

  if (!groups.length && !canGroup && !isOwner) return null;

  return (
    <div className="shrink-0 border-b border-line/80">
      <div className="flex items-center gap-1.5 px-3 py-2 sm:px-6">
        <div className="toolbar-row flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto" role="tablist" aria-label="Chats">
          <button type="button" role="tab" aria-selected={channel === null} onClick={() => onChannel(null)} className={tab(channel === null)}>
            Everyone
            <Badge count={unread[""]} />
          </button>
          {groups.map((group) => (
            <button
              key={group.id}
              type="button"
              role="tab"
              aria-selected={channel === group.id}
              onClick={() => onChannel(group.id)}
              className={tab(channel === group.id)}
              title={`${group.name}: private group`}
            >
              <LockIcon />
              <span className="max-w-32 truncate">{group.name}</span>
              <Badge count={unread[group.id]} />
            </button>
          ))}
          {canGroup ? (
            <button
              type="button"
              onClick={() => setEditing("new")}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-dashed border-line px-3 text-xs font-semibold text-ink-muted transition hover:border-accent hover:text-accent"
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden>
                <path d="M12 5v14M5 12h14" />
              </svg>
              Group
            </button>
          ) : null}
        </div>
        {isOwner ? (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Chat settings"
            title="Chat settings"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-muted transition hover:bg-paper hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
              <circle cx="16" cy="7" r="2" />
              <circle cx="10" cy="17" r="2" />
            </svg>
          </button>
        ) : null}
      </div>

      {active ? (
        <div className="flex items-center gap-2 bg-paper/70 px-3 py-1.5 text-xs text-ink-muted sm:px-6">
          <LockIcon className="h-3.5 w-3.5 shrink-0 text-accent" />
          <span className="min-w-0 flex-1 truncate">
            Only members see this · {active.members.length} {active.members.length === 1 ? "member" : "members"} · made by{" "}
            {mine ? "you" : active.owner.name}
          </span>
          {mine ? (
            <>
              <button type="button" onClick={() => setEditing(active)} className="shrink-0 rounded-full px-2 py-1 font-semibold text-ink transition hover:bg-surface">
                Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await dialogs.confirm({
                    title: `Delete “${active.name}”?`,
                    message: "The group and all its messages are deleted for everyone in it. This can’t be undone.",
                    confirmLabel: "Delete group",
                    danger: true,
                  });
                  if (!ok) return;
                  const problem = await onDelete(active.id);
                  if (problem) dialogs.notify(problem, "error");
                }}
                className="shrink-0 rounded-full px-2 py-1 font-semibold text-danger transition hover:bg-danger/10"
              >
                Delete
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={async () => {
                const ok = await dialogs.confirm({
                  title: `Leave “${active.name}”?`,
                  message: "You won’t see its messages any more unless someone adds you back.",
                  confirmLabel: "Leave group",
                  danger: true,
                });
                if (!ok) return;
                const problem = await onLeave(active.id);
                if (problem) dialogs.notify(problem, "error");
              }}
              className="shrink-0 rounded-full px-2 py-1 font-semibold text-ink transition hover:bg-surface"
            >
              Leave
            </button>
          )}
        </div>
      ) : null}

      {editing && meId ? (
        <GroupDialog
          group={editing === "new" ? null : editing}
          people={people.filter((p) => p.id !== meId)}
          meId={meId}
          onClose={() => setEditing(null)}
          onSave={(name, members, historyForNew) =>
            editing === "new"
              ? onCreate(name, members, historyForNew)
              : onUpdate(editing.id, { name, members, historyForNew })
          }
        />
      ) : null}
      {settingsOpen ? <SettingsDialog settings={settings} onSave={onSettings} onClose={() => setSettingsOpen(false)} /> : null}
    </div>
  );
}
