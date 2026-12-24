import { afterEach, describe, expect, it, vi } from "vitest";

import { introSeen, noteIntroSeen } from "./intro-memory";
import { appEntry, keyMove, stepAfter, swipeMove } from "./walk";

const key = (over: Partial<Parameters<typeof keyMove>[0]>) =>
  keyMove({ key: "ArrowRight", ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...over });

describe("moving through the steps", () => {
  it("stops at both ends", () => {
    expect(stepAfter(0, "back", 7)).toBe(0);
    expect(stepAfter(0, "next", 7)).toBe(1);
    expect(stepAfter(3, "back", 7)).toBe(2);
    expect(stepAfter(6, "next", 7)).toBe(6);
  });

  it("follows the arrow keys, but not the browser's own shortcuts", () => {
    expect(key({})).toBe("next");
    expect(key({ key: "ArrowLeft" })).toBe("back");
    expect(key({ key: "ArrowLeft", altKey: true })).toBeNull();
    expect(key({ key: "ArrowRight", metaKey: true })).toBeNull();
    expect(key({ key: "Enter" })).toBeNull();
  });

  it("tells a swipe from a tap and a scroll", () => {
    expect(swipeMove(-90, 10)).toBe("next");
    expect(swipeMove(90, -10)).toBe("back");
    expect(swipeMove(-20, 0)).toBeNull();
    expect(swipeMove(-60, 200)).toBeNull();
  });
});

describe("where the app starts", () => {
  it("shows the walkthrough unless a sign-in is under way", () => {
    expect(appEntry({ login: false, failed: false })).toBe("/welcome");
    expect(appEntry({ login: true, failed: false })).toBe("/login");
    expect(appEntry({ login: true, failed: true })).toBe("/login?error=link");
    expect(appEntry({ login: false, failed: true })).toBe("/login?error=link");
  });
});

describe("intro memory", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("remembers that it was shown", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    expect(introSeen()).toBe(false);
    noteIntroSeen();
    expect(introSeen()).toBe(true);
  });

  it("survives blocked storage", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(() => noteIntroSeen()).not.toThrow();
    expect(introSeen()).toBe(false);
  });
});
