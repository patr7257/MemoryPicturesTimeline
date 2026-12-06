"use client";

import { useEffect } from "react";

import { isAppShell, verifyUrlFromOpenedUrl } from "@/lib/app-shell";

// The native bridge on window.Capacitor. @capacitor/app is NOT in the web
// bundle, so there is no registerPlugin: the bridge's own addListener and
// nativePromise are called with the plugin's native names ("App",
// "appUrlOpen", "getLaunchUrl"). Same mechanism EndoMonday uses.
type Bridge = {
  isNativePlatform?: () => boolean;
  addListener?: (
    plugin: string,
    event: string,
    callback: (data: unknown) => void,
  ) => { remove?: () => unknown } | undefined;
  nativePromise?: (plugin: string, method: string, args?: object) => Promise<unknown>;
};

// Mounted once in the root layout, not only on /login: a sign-in link can be
// opened while the app sits on any page (signed out or not), and the cold start
// launch URL can arrive before any particular page is shown. A silent no-op
// outside the iPhone shell. VERIFY WHEN RUN ON A DEVICE: the appUrlOpen event
// and the getLaunchUrl call, both through the bridge.
export function AppLinkListener() {
  useEffect(() => {
    const cap = (window as unknown as { Capacitor?: Bridge }).Capacitor;
    if (!isAppShell(window as never) || !cap) return;
    const handled = new Set<string>();
    const open = (url: unknown) => {
      if (typeof url !== "string" || handled.has(url)) return;
      const target = verifyUrlFromOpenedUrl(url, window.location.origin);
      if (target === null) return;
      handled.add(url); // a token is single use: never load the same link twice
      window.location.replace(target);
    };
    let subscription: { remove?: () => unknown } | undefined;
    try {
      subscription = cap.addListener?.("App", "appUrlOpen", (data) => {
        open((data as { url?: unknown } | undefined)?.url);
      });
      void cap
        .nativePromise?.("App", "getLaunchUrl")
        ?.then((launch) => open((launch as { url?: unknown } | undefined)?.url))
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
