import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { disablePush, enablePush, reconcile, switchOffPush } from "./client";

// A browser with the permission granted, enough of it for the client plumbing.
let subscribed: boolean;
let posts: string[];
let store: Map<string, string>;

const subscription = {
  endpoint: "https://fcm.googleapis.com/x",
  toJSON: () => ({ endpoint: "https://fcm.googleapis.com/x", keys: { p256dh: "a", auth: "b" } }),
  unsubscribe: async () => {
    subscribed = false;
    return true;
  },
};
const registration = {
  pushManager: {
    getSubscription: async () => (subscribed ? subscription : null),
    subscribe: async () => {
      subscribed = true;
      return subscription;
    },
  },
};

beforeEach(() => {
  subscribed = true;
  posts = [];
  store = new Map();
  const Notification = { permission: "granted", requestPermission: async () => "granted" };
  vi.stubGlobal("Notification", Notification);
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }), PushManager: {}, Notification });
  vi.stubGlobal("navigator", {
    userAgent: "Mozilla/5.0 (Linux; Android 15)",
    platform: "Linux",
    maxTouchPoints: 5,
    serviceWorker: {
      register: async () => registration,
      getRegistration: async () => registration,
      ready: Promise.resolve(registration),
    },
  });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
  vi.stubGlobal("fetch", async (url: string, init?: { method?: string }) => {
    if (init?.method) posts.push(`${init.method} ${url}`);
    return { ok: true, status: 200, json: async () => ({ publicKey: "AAAA" }) };
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("switching notifications off on a device", () => {
  it("sticks: the next focus does not subscribe again", async () => {
    await switchOffPush();
    expect(subscribed).toBe(false);
    posts = [];
    expect(await reconcile()).toBe("off");
    expect(subscribed).toBe(false);
    expect(posts).toEqual([]);
  });
  it("is forgotten when switched on again", async () => {
    await switchOffPush();
    expect(await enablePush()).toBe("on");
    expect(subscribed).toBe(true);
    expect(await reconcile()).toBe("on");
  });
  it("is not set by signing out, so the next sign-in heals the subscription", async () => {
    await disablePush();
    expect(await reconcile()).toBe("on");
    expect(subscribed).toBe(true);
  });
});
