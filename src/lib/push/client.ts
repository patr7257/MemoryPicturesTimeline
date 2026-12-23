// Browser-side push plumbing (no React). Subscribing is per device; the server
// upserts by endpoint. Permission is only ever requested from enablePush(),
// which must be called from a click handler.
import { isAppShell } from "../app-shell";
import { pushSupport, urlBase64ToBytes, type PushSupport } from "./client-decisions";

export function isInstalledApp(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function currentSupport(): PushSupport {
  const nav = navigator;
  return pushSupport({
    userAgent: nav.userAgent,
    platform: nav.platform,
    maxTouchPoints: nav.maxTouchPoints,
    standalone: isInstalledApp(),
    appShell: isAppShell(window as never),
    hasServiceWorker: "serviceWorker" in navigator,
    hasPushManager: "PushManager" in window && "Notification" in window,
  });
}

async function registration(): Promise<ServiceWorkerRegistration> {
  await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

let cachedKey: string | null = null;
async function vapidKey(): Promise<string> {
  if (cachedKey) return cachedKey;
  const res = await fetch("/api/push/vapid");
  if (!res.ok) throw new Error(`vapid ${res.status}`);
  const { publicKey } = (await res.json()) as { publicKey: string };
  cachedKey = publicKey;
  return publicKey;
}

// POST with a small retry (3 attempts, 500 ms x attempt). A 401 is not retried
// and never tears anything down (session lapse is not a sign-out).
export async function postSubscription(sub: PushSubscriptionJSON): Promise<boolean> {
  const { endpoint, keys } = sub;
  if (!endpoint || !keys?.p256dh || !keys.auth) throw new Error("incomplete subscription");
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint, keys }),
      });
      if (res.ok) return true;
      if (res.status === 401 || res.status === 400) return false;
    } catch {
      // network blip, retry
    }
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }
  return false;
}

export type PushState = "on" | "off" | "denied" | "not-configured";

// "Switch off" is a choice about this device, and the permission stays granted,
// so it has to be remembered or the next focus would subscribe again.
const OFF_KEY = "vt.push.off";
function switchedOff(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) !== null;
  } catch {
    return false;
  }
}
function rememberOff(off: boolean): void {
  try {
    if (off) localStorage.setItem(OFF_KEY, "1");
    else localStorage.removeItem(OFF_KEY);
  } catch {
    // storage blocked: the choice lasts until the next focus
  }
}

// Never prompts. Heals a granted-but-unsubscribed device silently and re-posts
// the current subscription (idempotent upsert, re-keys a shared device).
let inflight: Promise<PushState> | null = null;
export function reconcile(): Promise<PushState> {
  inflight ??= doReconcile().finally(() => {
    inflight = null;
  });
  return inflight;
}

async function doReconcile(): Promise<PushState> {
  if (currentSupport() !== "supported") return "off";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission !== "granted" || switchedOff()) return "off";
  const key = await vapidKey().catch(() => "");
  if (!key) return "not-configured";
  const reg = await registration();
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToBytes(key),
    }));
  return (await postSubscription(sub.toJSON())) ? "on" : "off";
}

// Click handler only: the permission prompt needs the user gesture.
export async function enablePush(): Promise<PushState> {
  rememberOff(false);
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "denied";
  if (permission !== "granted") return "off";
  return reconcile();
}

export async function switchOffPush(): Promise<void> {
  rememberOff(true);
  // A heal already under way would subscribe again after the removal.
  await inflight?.catch(() => {});
  await disablePush();
}

// Deliberate sign-out or switching off: remove server row and browser subscription.
export async function disablePush(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/push/subscribe", {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ endpoint: sub.endpoint }),
  }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
