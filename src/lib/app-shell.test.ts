import { describe, expect, it } from "vitest";

import {
  appLinkTarget,
  isAppShell,
  mailedLinkFromVerifyUrl,
  verifyUrlFromOpenedUrl,
} from "./app-shell";

const ORIGIN = "https://memories.patrickrobel.dk";

describe("isAppShell", () => {
  it("is false without a window or without Capacitor", () => {
    expect(isAppShell(undefined)).toBe(false);
    expect(isAppShell({})).toBe(false);
    expect(isAppShell({ Capacitor: {} })).toBe(false);
  });

  it("is false in a browser where Capacitor says it is not native", () => {
    expect(isAppShell({ Capacitor: { isNativePlatform: () => false } })).toBe(false);
  });

  it("is true only when isNativePlatform() is true", () => {
    expect(isAppShell({ Capacitor: { isNativePlatform: () => true } })).toBe(true);
  });
});

describe("appLinkTarget", () => {
  it("is null without a token", () => {
    expect(appLinkTarget(null, null, ORIGIN)).toBeNull();
    expect(appLinkTarget("", "/timeline", ORIGIN)).toBeNull();
  });

  it("builds Better Auth's verify URL on the given origin and the scheme URL", () => {
    expect(appLinkTarget("abc", "/trips/1", ORIGIN)).toEqual({
      verifyUrl: `${ORIGIN}/api/auth/magic-link/verify?token=abc&callbackURL=%2Ftrips%2F1`,
      schemeUrl: "memories://app/link?token=abc&callbackURL=%2Ftrips%2F1",
    });
  });

  it("defaults the callback to /timeline", () => {
    expect(appLinkTarget("abc", null, ORIGIN)?.verifyUrl).toContain("callbackURL=%2Ftimeline");
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/\t/evil.example", ""])(
    "falls back to /timeline for callbackURL %j",
    (cb) => {
      const t = appLinkTarget("abc", cb, ORIGIN);
      expect(t?.verifyUrl).toBe(
        `${ORIGIN}/api/auth/magic-link/verify?token=abc&callbackURL=%2Ftimeline`,
      );
      expect(t?.schemeUrl).toBe("memories://app/link?token=abc&callbackURL=%2Ftimeline");
    },
  );

  it("encodes a token with & # or a space in both URLs", () => {
    const t = appLinkTarget("a&b#c d", "/", ORIGIN);
    expect(t?.verifyUrl).toContain("token=a%26b%23c+d");
    expect(t?.schemeUrl).toContain("token=a%26b%23c+d");
    expect(new URL(t!.verifyUrl).searchParams.get("token")).toBe("a&b#c d");
  });
});

describe("mailedLinkFromVerifyUrl", () => {
  it("turns Better Auth's verify URL into an /app/link URL on the same origin", () => {
    const verify = `${ORIGIN}/api/auth/magic-link/verify?token=tok&callbackURL=%2F`;
    expect(mailedLinkFromVerifyUrl(verify)).toBe(`${ORIGIN}/app/link?token=tok&callbackURL=%2F`);
  });

  it("keeps the origin of the verify URL (local dev)", () => {
    const verify = "http://localhost:3000/api/auth/magic-link/verify?token=t&callbackURL=%2F";
    expect(mailedLinkFromVerifyUrl(verify)).toBe("http://localhost:3000/app/link?token=t&callbackURL=%2F");
  });

  it("returns the URL unchanged without a token or when it is not a URL", () => {
    const noToken = `${ORIGIN}/api/auth/magic-link/verify?callbackURL=%2F`;
    expect(mailedLinkFromVerifyUrl(noToken)).toBe(noToken);
    expect(mailedLinkFromVerifyUrl("not a url")).toBe("not a url");
  });
});

describe("verifyUrlFromOpenedUrl", () => {
  const verify = `${ORIGIN}/api/auth/magic-link/verify?token=tok&callbackURL=%2F`;

  it("accepts the universal link and the scheme link", () => {
    expect(verifyUrlFromOpenedUrl(`${ORIGIN}/app/link?token=tok&callbackURL=%2F`, ORIGIN)).toBe(verify);
    expect(verifyUrlFromOpenedUrl("memories://app/link?token=tok&callbackURL=%2F", ORIGIN)).toBe(verify);
  });

  it("ignores other hosts, other paths and links without a token", () => {
    expect(verifyUrlFromOpenedUrl("https://evil.example/app/link?token=tok", ORIGIN)).toBeNull();
    expect(verifyUrlFromOpenedUrl(`${ORIGIN}/timeline?token=tok`, ORIGIN)).toBeNull();
    expect(verifyUrlFromOpenedUrl("memories://other/link?token=tok", ORIGIN)).toBeNull();
    expect(verifyUrlFromOpenedUrl(`${ORIGIN}/app/link`, ORIGIN)).toBeNull();
    expect(verifyUrlFromOpenedUrl("nonsense", ORIGIN)).toBeNull();
  });

  it("never lets a hostile callbackURL through", () => {
    const u = verifyUrlFromOpenedUrl(`${ORIGIN}/app/link?token=tok&callbackURL=https%3A%2F%2Fevil.example`, ORIGIN);
    expect(u).toContain("callbackURL=%2Ftimeline");
  });
});
