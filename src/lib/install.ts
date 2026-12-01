"use client";

import { useSyncExternalStore } from "react";

/**
 * Installing ShareAnything as an app. One app for the whole site: it opens the start
 * screen (/?app=1), where you type a note's name or start a new one.
 *
 * - Android, and Chrome/Edge on computers: the browser offers `beforeinstallprompt`,
 *   which we keep so an "Install app" button can show the real install dialog.
 * - iPhone/iPad: no install dialog exists for websites. People add it from the Share
 *   menu (Safari, and Chrome/Edge on iOS 16.4+), so we show those steps instead.
 */

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type Platform =
  | "ios-safari" // iPhone/iPad Safari: Share → Add to Home Screen
  | "ios-other" // Chrome, Edge or Firefox on iPhone: Share → Add to Home Screen (iOS 16.4+)
  | "ios-inapp" // Instagram, Facebook, WhatsApp… built-in browser: open in Safari first
  | "android"
  | "desktop";

export type InstallState = {
  platform: Platform;
  /** Opened as the installed app (from the Home Screen / app list). */
  installed: boolean;
  /** The browser's own install dialog is ready (Android, Chrome/Edge on computers). */
  canPrompt: boolean;
};

/** The start screen: where the installed app opens, and what the QR code points to. */
export const APP_START_PATH = "/?app=1";

const CHANGE = "shareanything:install-change";
let deferred: InstallPromptEvent | null = null;
let justInstalled = false;

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // we show our own button instead of the browser's mini bar
    deferred = event as InstallPromptEvent;
    window.dispatchEvent(new Event(CHANGE));
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
    justInstalled = true;
    window.dispatchEvent(new Event(CHANGE));
  });
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) {
    if (/FBAN|FBAV|Instagram|Line\/|WhatsApp|Snapchat|LinkedInApp|GSA\/|MicroMessenger|TikTok|musical_ly/i.test(ua)) return "ios-inapp";
    if (/CriOS|FxiOS|EdgiOS|OPiOS|Brave/i.test(ua)) return "ios-other";
    return "ios-safari";
  }
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

export function isInstalledApp() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (navigator as { standalone?: boolean }).standalone === true
  );
}

let cachedKey = "";
let cachedState: InstallState = { platform: "desktop", installed: false, canPrompt: false };

function getState(): InstallState {
  const next: InstallState = { platform: detectPlatform(), installed: isInstalledApp(), canPrompt: Boolean(deferred) };
  const key = `${next.platform}|${next.installed}|${next.canPrompt}`;
  if (key !== cachedKey) {
    cachedKey = key;
    cachedState = next;
  }
  return cachedState;
}

const SERVER_STATE: InstallState = { platform: "desktop", installed: false, canPrompt: false };

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE, onChange);
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", onChange);
  return () => {
    window.removeEventListener(CHANGE, onChange);
    media.removeEventListener("change", onChange);
  };
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, getState, () => SERVER_STATE);
}

/** Shows the browser's install dialog. Resolves to whether the app was installed. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  deferred = null; // a prompt can only be used once
  window.dispatchEvent(new Event(CHANGE));
  await event.prompt();
  const { outcome } = await event.userChoice;
  return outcome === "accepted";
}

export function wasJustInstalled() {
  return justInstalled;
}

// ---- recent notes (shown on the start screen) ----

export type RecentNote = { id: string; title: string; at: number };
const RECENT_KEY = "shareanything:recent";
const RECENT_MAX = 12;
const RECENT_CHANGE = "shareanything:recent-change";

export function getRecentNotes(): RecentNote[] {
  try {
    const list = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(list)
      ? list.filter((n) => n && typeof n.id === "string" && typeof n.at === "number").slice(0, RECENT_MAX)
      : [];
  } catch {
    return [];
  }
}

function saveRecent(list: RecentNote[]) {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, RECENT_MAX)));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(RECENT_CHANGE));
}

/** Remembers that you opened a note (newest first). */
export function rememberNote(id: string, title: string) {
  const list = getRecentNotes().filter((n) => n.id !== id);
  list.unshift({ id, title: title.slice(0, 120), at: Date.now() });
  saveRecent(list);
}

export function forgetNote(id: string) {
  saveRecent(getRecentNotes().filter((n) => n.id !== id));
}

let recentRaw = "";
let recentCached: RecentNote[] = [];
function getRecentSnapshot() {
  let raw = "[]";
  try {
    raw = localStorage.getItem(RECENT_KEY) ?? "[]";
  } catch {
    // ignore
  }
  if (raw !== recentRaw) {
    recentRaw = raw;
    recentCached = getRecentNotes();
  }
  return recentCached;
}
const EMPTY: RecentNote[] = [];
function subscribeRecent(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === RECENT_KEY) onChange();
  };
  window.addEventListener(RECENT_CHANGE, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(RECENT_CHANGE, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useRecentNotes(): RecentNote[] {
  return useSyncExternalStore(subscribeRecent, getRecentSnapshot, () => EMPTY);
}

const noop = () => () => {};
/** This site's address ("https://…"), or the live site's while rendering on the server. */
export function useOrigin(): string {
  return useSyncExternalStore(noop, () => window.location.origin, () => "https://shareanything.yashkumarram.com");
}
