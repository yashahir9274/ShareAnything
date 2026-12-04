"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as Y from "yjs";
import type {
  JoinResult,
  LockStateEvent,
  LockedEvent,
  PasswordChangeInfo,
  NoteSnapshot,
  SetPasswordResult,
  RecoverResult,
  UnlockResult,
  UpdateResult,
  YUpdatePayload,
} from "@/lib/note-types";
import { getSocket, isSocketConnected, subscribeToConnection } from "@/lib/socket";
import { getIdentity } from "@/lib/identity";

/** Result of setting or resetting a password: an error, or a new recovery code to show once. */
export type PasswordChange = { error: string | null; recoveryCode?: string; byOwner?: boolean };

export type Access = "loading" | "locked" | "open" | "unavailable" | "removed";
export type SaveState = "saved" | "syncing" | "error";

/** Transaction origin for changes that came from the server, so they aren't echoed back. */
export const REMOTE = Symbol("remote");
const SEND_DELAY_MS = 60;

function tokenKey(noteId: string) {
  return `shareanything:token:${noteId}`;
}

export function readToken(noteId: string) {
  try {
    return sessionStorage.getItem(tokenKey(noteId)) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeToken(noteId: string, token: string | null) {
  try {
    if (token) sessionStorage.setItem(tokenKey(noteId), token);
    else sessionStorage.removeItem(tokenKey(noteId));
  } catch {
    // Storage unavailable (private mode): the note asks for the password again on reload.
  }
}

function bytes(value: Uint8Array | ArrayBuffer) {
  return value instanceof Uint8Array ? value : new Uint8Array(value);
}

/**
 * Keeps a Yjs document for one note in sync with the server. Local edits are
 * batched and sent as Yjs updates; remote updates merge in without conflicts.
 */
export function useNoteSync(noteId: string) {
  const connected = useSyncExternalStore(subscribeToConnection, isSocketConnected, () => false);

  const [doc, setDoc] = useState(() => new Y.Doc());
  const [access, setAccessState] = useState<Access>("loading");
  const [locked, setLocked] = useState(false);
  /** "Lock again after" time in minutes (null = never). */
  const [relockMinutes, setRelockMinutes] = useState<number | null>(null);
  /** Why the lock screen is showing: someone set a new password, or your unlock expired. */
  const [lockReason, setLockReason] = useState<"password-set" | "expired" | null>(null);
  /** Who last changed the password (shown on the lock screen). */
  const [lockChange, setLockChange] = useState<PasswordChangeInfo | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [saveError, setSaveError] = useState("");

  const accessRef = useRef<Access>("loading");
  const queueRef = useRef<Uint8Array[]>([]);
  const inFlightRef = useRef(0);
  const timerRef = useRef<number | null>(null);

  const setAccess = useCallback((next: Access) => {
    accessRef.current = next;
    setAccessState(next);
  }, []);

  /** The server rejected our changes: throw away the local copy and load the server's. */
  const resync = useCallback(
    (reason: string) => {
      queueRef.current = [];
      setSaveState("error");
      setSaveError(`Change not saved: ${reason}`);
      setAccess("loading");
      setDoc(new Y.Doc());
    },
    [setAccess],
  );

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (!queueRef.current.length || accessRef.current !== "open") return;
    const socket = getSocket();
    if (!socket.connected) return; // resent from the state vector diff on rejoin

    const update = Y.mergeUpdates(queueRef.current);
    queueRef.current = [];
    inFlightRef.current += 1;
    socket.emit("note:yupdate", { noteId, update }, (result: UpdateResult) => {
      inFlightRef.current -= 1;
      if (result.ok) {
        if (!queueRef.current.length && !inFlightRef.current) setSaveState("saved");
        setSaveError("");
        return;
      }
      if (result.resync) {
        resync(result.error);
        return;
      }
      queueRef.current.unshift(update);
      setSaveState("error");
      setSaveError(result.error);
    });
  }, [noteId, resync]);

  // Queue local edits.
  useEffect(() => {
    function handleUpdate(update: Uint8Array, origin: unknown) {
      if (origin === REMOTE) return;
      queueRef.current.push(update);
      setSaveState("syncing");
      if (timerRef.current === null) timerRef.current = window.setTimeout(flush, SEND_DELAY_MS);
    }
    doc.on("update", handleUpdate);
    return () => {
      doc.off("update", handleUpdate);
    };
  }, [doc, flush]);

  const applySnapshot = useCallback(
    (snapshot: NoteSnapshot) => {
      if (!snapshot?.state || !snapshot.stateVector) {
        setSaveState("error");
        setSaveError("Server sent an unexpected reply — restart the server");
        return;
      }
      try {
        Y.applyUpdate(doc, bytes(snapshot.state), REMOTE);
      } catch {
        setSaveState("error");
        setSaveError("Couldn’t read the note from the server");
        return;
      }
      // Everything we have that the server doesn't (including edits made offline).
      const missing = Y.encodeStateAsUpdate(doc, bytes(snapshot.stateVector));
      queueRef.current = missing.byteLength > 2 ? [missing] : [];
      setLocked(snapshot.locked);
      setRelockMinutes(snapshot.relockMinutes ?? null);
      setLockReason(null);
      setAccess("open");
      flush();
    },
    [doc, flush, setAccess],
  );

  // Join on every (re)connect, and again after a resync replaces the doc.
  useEffect(() => {
    if (!connected) return;
    const socket = getSocket();
    let cancelled = false;

    // Your device key: whoever opens a brand-new note first becomes its owner (chat settings).
    const me = getIdentity();
    socket.emit("note:join", { noteId, token: readToken(noteId), userId: me.id, secret: me.secret }, (result: JoinResult) => {
      if (cancelled) return;
      if (!result.ok) {
        setSaveState("error");
        setSaveError(result.error);
        // This address can't be used (e.g. it has a blocked word): show why instead of "Opening…".
        if (result.unavailable) setAccess("unavailable");
        if (result.removed) setAccess("removed");
        return;
      }
      if (result.status === "locked") {
        setLockChange(result.change ?? null);
        writeToken(noteId, null);
        queueRef.current = [];
        setAccess("locked");
        return;
      }
      applySnapshot(result.note);
    });

    function handleRemote(payload: YUpdatePayload) {
      if (payload.noteId !== noteId || !payload.update) return;
      try {
        Y.applyUpdate(doc, bytes(payload.update), REMOTE);
      } catch {
        // A bad remote update would desync us; reload the server's copy instead.
        resync("received a damaged update");
      }
    }

    function handleLockState(payload: LockStateEvent) {
      if (payload.noteId !== noteId) return;
      setLocked(payload.locked);
      setRelockMinutes(payload.relockMinutes ?? null);
    }

    function handleLocked(payload: LockedEvent) {
      if (payload.noteId !== noteId) return;
      setLockReason(payload.reason ?? null);
      if (payload.change !== undefined) setLockChange(payload.change ?? null);
      writeToken(noteId, null);
      queueRef.current = [];
      setAccess("locked");
    }

    socket.on("note:yupdate", handleRemote);
    socket.on("note:lock-state", handleLockState);
    socket.on("note:locked", handleLocked);
    // The site admin deleted this note: start a fresh one and say why.
    function handleDeleted(payload: { noteId: string }) {
      if (payload.noteId !== noteId) return;
      try {
        sessionStorage.setItem("shareanything:note-deleted", noteId);
      } catch {
        // ignore
      }
      window.location.replace("/");
    }
    socket.on("note:deleted", handleDeleted);
    // The site admin removed this person from the note.
    function handleRemoved(payload: { noteId: string }) {
      if (payload.noteId !== noteId) return;
      queueRef.current = [];
      setSaveError("The site admin removed you from this note.");
      setAccess("removed");
    }
    socket.on("note:removed", handleRemoved);

    return () => {
      cancelled = true;
      flush();
      socket.emit("note:leave", noteId);
      socket.off("note:yupdate", handleRemote);
      socket.off("note:lock-state", handleLockState);
      socket.off("note:locked", handleLocked);
      socket.off("note:deleted", handleDeleted);
      socket.off("note:removed", handleRemoved);
    };
  }, [connected, noteId, doc, flush, applySnapshot, setAccess, resync]);

  // Send the last batch when the tab closes.
  useEffect(() => {
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, [flush]);

  const unlock = useCallback(
    (password: string) =>
      new Promise<string | null>((resolve) => {
        getSocket().emit("note:unlock", { noteId, password }, (result: UnlockResult) => {
          if (!result.ok) return resolve(result.error);
          writeToken(noteId, result.token);
          applySnapshot(result.note);
          resolve(null);
        });
      }),
    [noteId, applySnapshot],
  );

  /** Sets (or with null, removes) the note password. Resolves to an error message or null. */
  /**
   * password: string = set a new one, null = remove protection,
   * undefined = keep the current password and only change the re-lock time.
   */
  const changePassword = useCallback(
    (password: string | null | undefined, relock: number | null = null) => {
      flush();
      return new Promise<PasswordChange>((resolve) => {
        const payload = {
          noteId,
          relockMinutes: password === null ? null : relock,
          // Proves this device set the password: only it may change or remove it.
          secret: getIdentity().secret,
          ...(password === undefined ? {} : { password }),
        };
        getSocket().emit("note:set-password", payload, (result: SetPasswordResult) => {
          if (!result.ok) return resolve({ error: result.error });
          writeToken(noteId, result.token || null);
          setLocked(password !== null);
          setRelockMinutes(password === null ? null : relock);
          resolve({ error: null, recoveryCode: result.recoveryCode });
        });
      });
    },
    [noteId, flush],
  );

  /** "Forgot password?": a new password with the recovery code (or, without one, from the device that set it). */
  const recover = useCallback(
    (code: string, password: string) =>
      new Promise<PasswordChange>((resolve) => {
        const me = getIdentity();
        getSocket()
          .timeout(15000)
          .emit(
            "note:recover",
            { noteId, code: code.trim() || undefined, secret: me.secret, userId: me.id, user: { id: me.id, name: me.name, color: me.color }, password },
            (error: unknown, result: RecoverResult) => {
              if (error) return resolve({ error: "Couldn’t reach the server. Try again." });
              if (!result.ok) return resolve({ error: result.error });
              writeToken(noteId, result.token);
              applySnapshot(result.note);
              resolve({ error: null, recoveryCode: result.recoveryCode, byOwner: result.byOwner });
            },
          );
      }),
    [noteId, applySnapshot],
  );

  return { doc, access, locked, relockMinutes, lockReason, lockChange, connected, saveState, saveError, unlock, changePassword, recover };
}

/** Current string value of a Y.Text, re-rendering on changes. */
export function useYText(text: Y.Text) {
  const subscribe = useCallback(
    (onChange: () => void) => {
      text.observe(onChange);
      return () => text.unobserve(onChange);
    },
    [text],
  );
  return useSyncExternalStore(subscribe, () => text.toString(), () => "");
}

/** Replaces a Y.Text's content with `next`, touching only the changed middle so concurrent edits merge. */
export function setYText(text: Y.Text, next: string) {
  const prev = text.toString();
  if (prev === next) return;
  let start = 0;
  while (start < prev.length && start < next.length && prev[start] === next[start]) start += 1;
  let end = 0;
  while (
    end < prev.length - start &&
    end < next.length - start &&
    prev[prev.length - 1 - end] === next[next.length - 1 - end]
  ) {
    end += 1;
  }
  text.doc?.transact(() => {
    const removed = prev.length - start - end;
    if (removed > 0) text.delete(start, removed);
    const inserted = next.slice(start, next.length - end);
    if (inserted) text.insert(start, inserted);
  });
}

/** A value in a Y.Map, re-rendering on changes. */
export function useYMapValue<T>(map: Y.Map<unknown>, key: string, fallback: T): T {
  const subscribe = useCallback(
    (onChange: () => void) => {
      map.observe(onChange);
      return () => map.unobserve(onChange);
    },
    [map],
  );
  return useSyncExternalStore(
    subscribe,
    () => (map.has(key) ? (map.get(key) as T) : fallback),
    () => fallback,
  );
}
