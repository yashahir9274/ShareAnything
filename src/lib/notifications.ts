"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_NOTIFY_PREFS, cleanNotifyPrefs, type NotifyPrefs } from "@/lib/push-types";

/**
 * Browser notifications. They never include message text — only who did what.
 * Chat messages and files arrive by Web Push (the server sends them, so they work with
 * the tab closed or the phone locked); other events are shown by the open page.
 */

/** "install" = iPhone/iPad Safari: notifications only work after Add to Home Screen. */
export type NotifyState = "unsupported" | "install" | "insecure" | "blocked" | "off" | "on";
/** Result of asking: "dismissed" = the browser didn't show the prompt or it was closed. */
export type EnableResult = NotifyState | "dismissed";

const KEY = "shareanything:notifications";
const CHANGE_EVENT = "shareanything:notify-change";
const CLICK_MESSAGE = "shareanything:notification-click";

function supported() {
  return typeof window !== "undefined" && "Notification" in window;
}

/** Where to allow notifications by hand, for this browser (when no permission prompt appears). */
export function allowNotificationsHint(): string {
  const ua = navigator.userAgent;
  const installed = isInstalledApp();
  if (/SamsungBrowser/i.test(ua)) return "Samsung Internet: tap ☰ → Settings → Sites and downloads → Notifications, and allow this site. Then tap the bell again.";
  if (/MiuiBrowser|XiaoMi/i.test(ua)) return "Mi Browser: tap ⋮ → Settings → Notifications and allow this site, and allow notifications for the browser in phone Settings → Apps.";
  if (/Android/i.test(ua) && installed) return "Long-press the ShareAnything icon → App info → Notifications → Allow. Then open the app and tap the bell again.";
  if (/Android/i.test(ua)) return "Tap the icon left of the address bar → Permissions (or Site settings) → Notifications → Allow. Also check phone Settings → Apps → your browser → Notifications.";
  if (isIos()) return "iPhone: open ShareAnything from the Home Screen icon (not Safari), then tap the bell. If it’s still off: Settings → Notifications → ShareAnything.";
  return "Click the icon left of the address bar → Notifications → Allow, then reload the page.";
}

/** iPhone/iPad (iPadOS reports itself as a Mac with touch). */
function isIos() {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function isInstalledApp() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

export function getNotifyState(): NotifyState {
  if (typeof window === "undefined") return "unsupported";
  // iOS only allows notifications for web apps added to the Home Screen (iOS 16.4+).
  if (!supported()) return isIos() && !isInstalledApp() ? "install" : "unsupported";
  // Browsers only allow notifications on https:// (and localhost).
  if (!window.isSecureContext) return "insecure";
  if (Notification.permission === "denied") return "blocked";
  let wanted = false;
  try {
    wanted = localStorage.getItem(KEY) === "on";
  } catch {
    // ignore
  }
  return wanted && Notification.permission === "granted" ? "on" : "off";
}

function setWanted(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

// ---- service worker (shows notifications + routes clicks back to the page) ----

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

function getRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return Promise.resolve(null);
  registration ??= navigator.serviceWorker
    .register("/sw.js", { scope: "/" })
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
  return registration;
}

/** What to do when a notification with a given tag is clicked. */
const clickHandlers = new Map<string, () => void>();
let listening = false;

function listenForClicks() {
  if (listening || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  listening = true;
  navigator.serviceWorker.addEventListener("message", (event: MessageEvent) => {
    const data = event.data as { type?: string; tag?: string; url?: string } | null;
    if (data?.type !== CLICK_MESSAGE || !data.tag) return;
    const handler = clickHandlers.get(data.tag);
    if (handler) return handler();
    // A push notification: go to the tab in its link (#chat, #files).
    try {
      const target = new URL(data.url ?? "", window.location.href);
      if (target.pathname !== window.location.pathname) return;
      if (window.location.hash === target.hash) window.dispatchEvent(new HashChangeEvent("hashchange"));
      else window.location.hash = target.hash;
    } catch {
      // ignore
    }
  });
}

type ShowOptions = { title: string; body: string; tag: string; url?: string; onClick?: () => void };

/** Shows a notification now (via the service worker when possible). */
async function show(options: ShowOptions) {
  if (options.onClick) clickHandlers.set(options.tag, options.onClick);
  listenForClicks();
  const settings: NotificationOptions & { renotify?: boolean } = {
    body: options.body,
    tag: options.tag,
    // Alert again for each new event, instead of silently replacing the last one with the same tag.
    renotify: true,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { url: options.url ?? window.location.href },
  };
  const reg = await getRegistration();
  if (reg) {
    try {
      await reg.showNotification(options.title, settings);
      return;
    } catch {
      // fall back below
    }
  }
  try {
    const notification = new Notification(options.title, settings);
    notification.onclick = () => {
      window.focus();
      options.onClick?.();
      notification.close();
    };
  } catch {
    // This browser only allows notifications from a service worker, and that failed.
  }
}

/** Asks for permission (must be called from a click) and turns notifications on. */
export async function enableNotifications(): Promise<EnableResult> {
  const state = getNotifyState();
  if (state === "unsupported" || state === "install" || state === "insecure") return state;
  let permission: NotificationPermission = Notification.permission;
  if (permission === "default") {
    // Some browsers (Samsung Internet, Mi Browser, some installed apps) never answer or show
    // nothing: give up after a while so the button can explain what to do instead.
    const asked = new Promise<NotificationPermission>((resolve) => {
      try {
        const maybe = Notification.requestPermission(resolve);
        if (maybe && typeof maybe.then === "function") void maybe.then(resolve, () => resolve("default"));
      } catch {
        resolve("default");
      }
    });
    permission = await Promise.race([asked, new Promise<NotificationPermission>((resolve) => setTimeout(() => resolve("default"), 20000))]);
    permission = Notification.permission === "default" ? permission : Notification.permission;
  }
  if (permission === "default") return "dismissed";
  setWanted(permission === "granted");
  const result = getNotifyState();
  if (result === "on") {
    // A real notification straight away, so people can see it works.
    void show({
      title: "Notifications are on",
      body: "You’ll be told about new messages and files, even when this note is closed.",
      tag: "shareanything:welcome",
    });
  }
  return result;
}

const ASKED_KEY = "shareanything:notifications-asked";

/**
 * Asks for permission once, the first time someone opens Chat (call it from a click,
 * which browsers require). Returns null if we've asked before or there's nothing to ask.
 * After that, the bell in the top header is how people change it.
 */
export async function askOnceForNotifications(): Promise<EnableResult | null> {
  try {
    if (localStorage.getItem(ASKED_KEY)) return null;
    localStorage.setItem(ASKED_KEY, "1");
  } catch {
    return null;
  }
  if (getNotifyState() !== "off") return null;
  return enableNotifications();
}

export function disableNotifications() {
  setWanted(false);
  // Turned off on purpose: don't carry the old notes over when they're turned on again.
  try {
    localStorage.removeItem(ENDPOINT_KEY);
  } catch {
    // ignore
  }
  // Drop the push subscription: the server forgets it (for every note) on its next send.
  void getPushSubscription(null).then((subscription) => subscription?.unsubscribe());
}

// ---- Web Push ----

function keyToBytes(base64url: string) {
  const base64 = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

function sameKey(a: ArrayBuffer | null, b: Uint8Array) {
  // Safari often doesn't report the key a subscription was made with. Treat "unknown" as
  // the same key: throwing the subscription away on every visit just churns endpoints.
  if (!a) return true;
  if (a.byteLength !== b.byteLength) return false;
  const view = new Uint8Array(a);
  return view.every((byte, index) => byte === b[index]);
}

/**
 * This browser's push subscription. With a server key, creates (or renews) one;
 * with null, only returns an existing one. Null when push isn't available.
 */
export async function getPushSubscription(serverKey: string | null): Promise<PushSubscription | null> {
  if (typeof window === "undefined" || !("PushManager" in window)) return null;
  const reg = await getRegistration();
  if (!reg?.pushManager) return null;
  try {
    const existing = await reg.pushManager.getSubscription();
    if (!serverKey) return existing;
    const key = keyToBytes(serverKey);
    const subscription =
      existing && sameKey(existing.options.applicationServerKey, key)
        ? existing
        : await (async () => {
            if (existing) await existing.unsubscribe(); // made with another server key
            return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
          })();
    void renewIfChanged(subscription);
    return subscription;
  } catch {
    // e.g. Brave with "Google services for push messaging" off, or a private window.
    return null;
  }
}

const ENDPOINT_KEY = "shareanything:push-endpoint";

/**
 * The browser can swap its push address at any time (Safari never says so). If this one
 * differs from the last one we used, have the server move every note over to it, so
 * notifications keep arriving for notes that aren't open.
 */
async function renewIfChanged(subscription: PushSubscription) {
  let previous: string | null = null;
  try {
    previous = localStorage.getItem(ENDPOINT_KEY);
  } catch {
    return;
  }
  if (previous === subscription.endpoint) return;
  if (previous) {
    try {
      const response = await fetch("/api/push/renew", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ oldEndpoint: previous, subscription: subscription.toJSON() }),
      });
      if (!response.ok && response.status !== 400) return; // try again next time
    } catch {
      return;
    }
  }
  try {
    localStorage.setItem(ENDPOINT_KEY, subscription.endpoint);
  } catch {
    // ignore
  }
}

/** Notes whose chat/file notifications come by push (so the page doesn't show them too). */
const pushNotes = new Set<string>();

export function setPushActive(noteId: string, active: boolean) {
  if (active) pushNotes.add(noteId);
  else pushNotes.delete(noteId);
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("focus", onChange); // permission may change in browser settings
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("focus", onChange);
  };
}

export function useNotifyState(): NotifyState {
  return useSyncExternalStore(subscribe, getNotifyState, () => "off" as NotifyState);
}

/** Someone who hasn't touched the mouse/keyboard for this long counts as away (e.g. walked off, screen locked). */
export const IDLE_AFTER_MS = 60_000;
let lastActivity = typeof performance !== "undefined" ? performance.now() : 0;
if (typeof window !== "undefined") {
  const mark = () => {
    lastActivity = performance.now();
  };
  for (const type of ["pointermove", "pointerdown", "keydown", "wheel", "touchstart", "scroll"]) {
    window.addEventListener(type, mark, { passive: true, capture: true });
  }
}

/** True when the person can't currently see the page (other tab, other app, minimised) or has been idle a while. */
export function pageIsAway() {
  return document.hidden || !document.hasFocus() || performance.now() - lastActivity > IDLE_AFTER_MS;
}

/** Sends this browser a real push from the server in ~3 seconds. Resolves to a message for the person. */
export async function sendTestNotification(
  emitTest: () => Promise<{ ok: boolean; devices?: number; error?: string }>,
): Promise<{ ok: boolean; message: string }> {
  const state = getNotifyState();
  if (state !== "on") return { ok: false, message: "Turn notifications on first." };
  const result = await emitTest().catch(() => ({ ok: false, error: "Couldn’t reach the server." }) as { ok: boolean; error?: string; devices?: number });
  if (!result.ok) return { ok: false, message: result.error ?? "Couldn’t send a test." };
  if (result.devices) {
    return { ok: true, message: "Test sent — it arrives in about 3 seconds. Switch to another app or tab to see it." };
  }
  // No push subscription (e.g. Brave without push, private window): fall back to a page notification.
  window.setTimeout(() => {
    void show({ title: "ShareAnything test", body: "Notifications work while this page is open 🎉", tag: "shareanything:test" });
  }, 3000);
  return {
    ok: false,
    message:
      "This browser can only show notifications while the page is open (push isn’t available here). A test will show in 3 seconds.",
  };
}

/**
 * Shows a notification if they're turned on and the page isn't in front.
 * `tag` groups notifications of one kind (a new one replaces the old one but still alerts).
 */
export function notifyIfAway(options: ShowOptions, { elsewhereInApp = false }: { elsewhereInApp?: boolean } = {}) {
  // Also notify when the page is open but on a different tab of the note (e.g. Document while a chat comes in).
  if (getNotifyState() !== "on" || (!pageIsAway() && !elsewhereInApp)) return;
  // Chat and file notifications come from the server when push works; don't show them twice.
  const [kind, noteId] = options.tag.split(":");
  if ((kind === "chat" || kind === "files") && pushNotes.has(noteId)) return;
  void show(options);
}

/** Registers the service worker early when notifications are already on (so clicks route back). */
export function prepareNotifications() {
  if (getNotifyState() === "on") {
    void getRegistration();
    listenForClicks();
  }
}

// ---- "Check notifications": every step from this device to the server, in plain words ----

export type CheckStatus = "ok" | "bad" | "warn" | "skip";
export type NotifyCheck = { label: string; status: CheckStatus; detail: string };
export type ServerPushStatus = {
  ok: boolean;
  saved?: boolean;
  savedForYou?: boolean;
  service?: string;
  yourDevices?: number;
  last?: { at: number; ok: boolean; status?: number; error?: string } | null;
  error?: string;
};

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

function agoText(at: number) {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : `${Math.round(hours / 24)} days ago`;
}

/** Why a push service refused a message, in words people can act on. */
function explainFailure(service: string, status?: number, error?: string) {
  const reason = /"reason"\s*:\s*"([^"]+)"/.exec(error ?? "")?.[1] ?? error ?? "";
  if (status === 404 || status === 410) return `${service} says this device’s subscription expired. Turn notifications off and on again.`;
  if (status === 403 || /BadJwtToken|InvalidJwt|Forbidden/i.test(reason)) return `${service} refused the server’s signature (${reason || status}). This is a server problem: tell the site owner.`;
  if (status === 429) return `${service} is limiting how fast notifications are sent. Wait a few minutes.`;
  if (status === 413) return `${service} said the message was too large. Tell the site owner.`;
  return `${service} refused the last notification${status ? ` (${status})` : ""}${reason ? `: ${reason}` : ""}.`;
}

/**
 * Runs every check on this device, then asks the server about this device's subscription.
 * Never changes anything: safe to run any time.
 */
export async function runNotificationChecks(
  askServer: (endpoint: string) => Promise<ServerPushStatus>,
): Promise<NotifyCheck[]> {
  const checks: NotifyCheck[] = [];
  const add = (label: string, status: CheckStatus, detail: string) => checks.push({ label, status, detail });
  const ios = isIos();
  const installed = isInstalledApp();

  if (ios) {
    add(
      "Opened from the Home Screen",
      installed ? "ok" : "bad",
      installed
        ? "This is the Home Screen app, which iPhone needs for notifications."
        : "iPhone only allows notifications in the Home Screen app. In Safari tap Share → Add to Home Screen, then open ShareAnything from that icon.",
    );
    if (!installed) return checks;
  } else {
    add("Browser", "ok", installed ? "Installed app" : "Browser tab");
  }

  if (!supported()) {
    add("Notifications supported", "bad", ios ? "Update to iOS 16.4 or newer." : "This browser can’t show notifications.");
    return checks;
  }
  if (!window.isSecureContext) {
    add("Secure address", "bad", "Notifications only work on https://.");
    return checks;
  }

  const permission = Notification.permission;
  add(
    "Permission",
    permission === "granted" ? "ok" : "bad",
    permission === "granted"
      ? "Allowed."
      : permission === "denied"
        ? ios
          ? "Blocked. Open iPhone Settings → Notifications → ShareAnything and allow notifications."
          : "Blocked. Allow notifications for this site in the browser’s site settings, then reload."
        : "Not asked yet. Tap the bell to allow notifications.",
  );
  const wanted = getNotifyState() === "on";
  add("Turned on in ShareAnything", wanted ? "ok" : "bad", wanted ? "On for this device." : "Tap the bell to turn them on.");

  const reg = await withTimeout(getRegistration(), 8000);
  add(
    "Background helper (service worker)",
    reg?.active ? "ok" : "bad",
    reg?.active ? "Running." : "Didn’t start. Close the app fully, open it again and re-run this check.",
  );
  if (!reg?.active) return checks;

  if (!("PushManager" in window) || !reg.pushManager) {
    add("Push supported", "bad", "This browser can only notify while the page is open.");
    return checks;
  }

  const subscription = await withTimeout(reg.pushManager.getSubscription(), 8000).catch(() => null);
  if (!subscription) {
    add(
      "Push subscription",
      "bad",
      permission === "granted" && wanted
        ? "This device has none yet. Keep this note open for a few seconds and run the check again. If it stays missing, turn notifications off and on."
        : "None, because notifications aren’t allowed and on yet.",
    );
    return checks;
  }

  const server = await withTimeout(askServer(subscription.endpoint), 10000).catch(() => null);
  const service = server?.service ?? "the push service";
  add("Push subscription", "ok", `Created with ${service}.`);
  if (!server || !server.ok) {
    add("Saved on the server", "warn", server?.error ?? "Couldn’t reach the server. Check your connection and try again.");
    return checks;
  }
  add(
    "Saved on the server",
    server.saved ? "ok" : "bad",
    server.saved
      ? "The server will send this device notifications for this note."
      : "The server doesn’t have this device for this note. Keep the note open a few seconds and check again, or turn notifications off and on.",
  );
  if (server.saved && !server.savedForYou) {
    add("Your name on this device", "warn", "It’s saved under another person on this device. Notifications for your own messages and mentions may differ.");
  }

  const last = server.last;
  if (!last) {
    add("Last delivery", "skip", "Nothing sent to this device yet. Use “Send test notification”, then run the check again.");
  } else if (last.ok) {
    add(
      "Last delivery",
      "ok",
      `${service} accepted the last notification ${agoText(last.at)}. If you didn’t see it, the phone hid it: check ${ios ? "Settings → Notifications → ShareAnything, and Focus" : "the system notification settings and Do Not Disturb"}.`,
    );
  } else {
    add("Last delivery", "bad", explainFailure(service, last.status, last.error));
  }
  return checks;
}

// ---- what to be notified about, per note (this device) ----

const PREFS_KEY = (noteId: string) => `shareanything:notify-prefs:${noteId}`;
const PREFS_CHANGE = "shareanything:notify-prefs-change";
const prefsCache = new Map<string, { raw: string | null; value: NotifyPrefs }>();

export function getNotifyPrefs(noteId: string): NotifyPrefs {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(PREFS_KEY(noteId));
  } catch {
    // ignore
  }
  const cached = prefsCache.get(noteId);
  if (cached && cached.raw === raw) return cached.value;
  let value = DEFAULT_NOTIFY_PREFS;
  try {
    value = (raw && cleanNotifyPrefs(JSON.parse(raw))) || DEFAULT_NOTIFY_PREFS;
  } catch {
    // keep the default
  }
  prefsCache.set(noteId, { raw, value });
  return value;
}

export function setNotifyPrefs(noteId: string, prefs: NotifyPrefs) {
  try {
    localStorage.setItem(PREFS_KEY(noteId), JSON.stringify(prefs));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(PREFS_CHANGE));
}

export function useNotifyPrefs(noteId: string): NotifyPrefs {
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener(PREFS_CHANGE, onChange);
      return () => window.removeEventListener(PREFS_CHANGE, onChange);
    },
    () => getNotifyPrefs(noteId),
    () => DEFAULT_NOTIFY_PREFS,
  );
}
