"use client";

import { useEffect } from "react";

import { authClient } from "@/lib/auth-client";
import {
  inviteUrlFromOpenedUrl,
  isAppShell,
  shouldHandleAppLink,
  verifyUrlFromOpenedUrl,
} from "@/lib/app-shell";
import { hasUnsavedWork } from "@/lib/stale-bundle";

// The native bridge on window.Capacitor. @capacitor/app is NOT in the web
// bundle, so there is no registerPlugin: the bridge's own addListener and
// nativePromise are called with the plugin's native names ("App",
// "appUrlOpen", "getLaunchUrl"). Same mechanism EndoMonday uses.
type Bridge = {
  addListener?: (
    plugin: string,
    event: string,
    callback: (data: unknown) => void,
  ) => { remove?: () => unknown } | undefined;
  nativePromise?: (plugin: string, method: string, args?: object) => Promise<unknown>;
};

const STORAGE_KEY = "memories.handledAppLinks";
const MAX_HANDLED = 20;

// A full page load rebuilds memory, and iOS keeps returning the launch URL for
// the whole app session, so handled links live in sessionStorage. Throws when
// storage is unusable; the caller then skips the launch URL.
function readHandled(): string[] {
  const raw = window.sessionStorage.getItem(STORAGE_KEY);
  const parsed: unknown = raw === null ? [] : JSON.parse(raw);
  return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
}

function recordHandled(handled: string[], url: string): void {
  window.sessionStorage.setItem(
    STORAGE_KEY,
    JSON.stringify([...handled, url].slice(-MAX_HANDLED)),
  );
}

// Signed in or not, or null when the check itself failed (offline): then the
// link is not handled.
async function isSignedIn(): Promise<boolean | null> {
  try {
    const res = await authClient.getSession();
    if (res.error) return null;
    return res.data?.session != null;
  } catch {
    return null;
  }
}

// Mounted once in the root layout, not only on /login: a sign-in link can be
// opened while the app sits on any page, and the cold start launch URL can
// arrive before any particular page is shown. A silent no-op outside the
// iPhone shell. VERIFY WHEN RUN ON A DEVICE: the appUrlOpen event and the
// getLaunchUrl call, both through the bridge.
export function AppLinkListener() {
  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: Bridge }).Capacitor;
    if (!isAppShell(window as never) || !cap) return;
    const inflight = new Set<string>();

    async function open(url: unknown, source: "launch" | "open") {
      if (typeof url !== "string" || inflight.has(url)) return;
      // An invitation opens its page, also for someone signed in: the page says
      // who that is and asks. Never over an upload that is still running.
      const invite = inviteUrlFromOpenedUrl(url, window.location.origin);
      if (invite !== null && hasUnsavedWork(document as never)) return;
      const target = invite ?? verifyUrlFromOpenedUrl(url, window.location.origin);
      if (target === null) return;
      let handled: string[] = [];
      try {
        handled = readHandled();
      } catch {
        // No storage: only live events, never the launch URL (it would loop).
        if (source === "launch") return;
      }
      inflight.add(url);
      try {
        const signedIn = invite === null ? await isSignedIn() : false;
        if (signedIn === null) return;
        // Tapping the invitation in the mail twice shows it twice.
        const before = invite !== null && source === "open" ? [] : handled;
        if (!shouldHandleAppLink({ url, handled: before, signedIn, source })) return;
        try {
          recordHandled(handled, url); // before navigating: the next page must see it
        } catch {
          if (source === "launch") return;
        }
        window.location.replace(target);
      } finally {
        inflight.delete(url);
      }
    }

    let subscription: { remove?: () => unknown } | undefined;
    try {
      subscription = cap.addListener?.("App", "appUrlOpen", (data) => {
        void open((data as { url?: unknown } | undefined)?.url, "open");
      });
      void cap
        .nativePromise?.("App", "getLaunchUrl")
        ?.then((launch) => open((launch as { url?: unknown } | undefined)?.url, "launch"))
        .catch(() => {});
    } catch {
      // Bridge shape differs from what is expected: do nothing.
    }
    return () => {
      try {
        void subscription?.remove?.();
      } catch {
        // already gone
      }
    };
  }, []);
  return null;
}
