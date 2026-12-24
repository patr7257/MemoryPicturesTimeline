import { describe, expect, it } from "vitest";

import {
  appLinkTarget,
  cleanCode,
  inviteSchemeUrl,
  inviteUrl,
  inviteUrlFromOpenedUrl,
  isAppShell,
  isAppUserAgent,
  isIosBrowser,
  isSignupLink,
  mailedLinkFromVerifyUrl,
  shouldHandleAppLink,
  verifyUrlFromOpenedUrl,
} from "./app-shell";

const ORIGIN = "https://vacationtimeline.com";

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

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "javascript:alert(1)", "/\t/evil.example", "/%2F%2Fevil.example", "/%5Cevil.example", "/%E0%A4%A", ""])(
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

describe("invitation links", () => {
  const token = "key-_1.secret";
  const url = `${ORIGIN}/app/link?invite=${token}`;

  it("use the path the installed iPhone app already opens", () => {
    expect(inviteUrl(token, ORIGIN)).toBe(url);
    expect(inviteUrlFromOpenedUrl(url, ORIGIN)).toBe(url);
    expect(inviteUrlFromOpenedUrl(inviteSchemeUrl(token), ORIGIN)).toBe(url);
  });

  it("are never followed as a sign-in link", () => {
    expect(verifyUrlFromOpenedUrl(url, ORIGIN)).toBeNull();
  });

  it("open only a page of this site, with nothing else carried over", () => {
    expect(inviteUrlFromOpenedUrl(`${url}&callbackURL=https%3A%2F%2Fevil.example`, ORIGIN)).toBe(url);
    expect(inviteUrlFromOpenedUrl(`https://evil.example/app/link?invite=${token}`, ORIGIN)).toBeNull();
    expect(inviteUrlFromOpenedUrl(`${ORIGIN}/timeline?invite=${token}`, ORIGIN)).toBeNull();
    expect(inviteUrlFromOpenedUrl(`${ORIGIN}/app/link?token=t`, ORIGIN)).toBeNull();
    expect(inviteUrlFromOpenedUrl("nonsense", ORIGIN)).toBeNull();
  });
});

describe("shouldHandleAppLink", () => {
  const url = "https://vacationtimeline.com/app/link?token=tok";
  it("handles a fresh link when signed out, from either source", () => {
    expect(shouldHandleAppLink({ url, handled: [], signedIn: false, source: "open" })).toBe(true);
    expect(shouldHandleAppLink({ url, handled: ["other"], signedIn: false, source: "launch" })).toBe(true);
  });

  it("ignores a link when a session exists (never switches accounts)", () => {
    expect(shouldHandleAppLink({ url, handled: [], signedIn: true, source: "open" })).toBe(false);
    expect(shouldHandleAppLink({ url, handled: [], signedIn: true, source: "launch" })).toBe(false);
  });

  it("ignores a link already handled in this app session", () => {
    expect(shouldHandleAppLink({ url, handled: [url], signedIn: false, source: "launch" })).toBe(false);
  });

  it("ignores an empty url", () => {
    expect(shouldHandleAppLink({ url: "", handled: [], signedIn: false, source: "open" })).toBe(false);
  });
});

describe("isIosBrowser", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15";
  it("is true for iPhone, iPad and the iPadOS desktop UA with touch", () => {
    expect(isIosBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", 5)).toBe(true);
    expect(isIosBrowser("Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1", 5)).toBe(true);
    expect(isIosBrowser(mac, 5)).toBe(true);
  });

  it("is false for a Mac without touch, Windows Chrome and Android Chrome", () => {
    expect(isIosBrowser(mac, 0)).toBe(false);
    expect(isIosBrowser("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36", 0)).toBe(false);
    expect(isIosBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36", 5)).toBe(false);
  });
});

describe("isAppUserAgent", () => {
  const webkit = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  it("knows the iPhone app and a home-screen install", () => {
    expect(isAppUserAgent(`${webkit} Mobile/15E148`)).toBe(true);
    expect(isAppUserAgent("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) VacationTimelineApp")).toBe(true);
  });
  it("is false for browsers on phones and computers", () => {
    expect(isAppUserAgent(`${webkit} Version/18.7 Mobile/15E148 Safari/604.1`)).toBe(false);
    expect(isAppUserAgent("Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36")).toBe(false);
    expect(isAppUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36")).toBe(false);
    expect(isAppUserAgent("")).toBe(false);
  });
});

describe("isSignupLink", () => {
  const verify = (callback: string) => `https://x.example/api/auth/magic-link/verify?token=t&callbackURL=${encodeURIComponent(callback)}`;
  it("is true only for the mail that finishes a sign-up", () => {
    expect(isSignupLink(verify("/signup/complete"))).toBe(true);
    expect(isSignupLink(verify("/"))).toBe(false);
    expect(isSignupLink(verify("/timeline"))).toBe(false);
    expect(isSignupLink("nonsense")).toBe(false);
  });
});

describe("cleanCode", () => {
  it("keeps the first six digits of whatever was typed", () => {
    expect(cleanCode("123 456")).toBe("123456");
    expect(cleanCode("Code: 12-34-56-78")).toBe("123456");
    expect(cleanCode("abc")).toBe("");
  });
});
