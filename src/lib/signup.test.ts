import { describe, expect, it } from "vitest";

import { afterSignup, cleanSignup, MAX_REQUESTS_PER_HOUR, RESEND_AFTER_MS, SIGNUP_TTL_MS, signupExpired, signupOpen, signupStep } from "./signup";

const NOW = new Date(Date.UTC(2027, 0, 5, 12, 0, 0));
const ago = (ms: number) => new Date(NOW.getTime() - ms);

describe("signupOpen", () => {
  it("opens only on exactly 1", () => {
    expect(signupOpen({ SIGNUP_OPEN: "1" })).toBe(true);
    for (const v of [undefined, "", "0", "true", "1 "]) expect(signupOpen({ SIGNUP_OPEN: v })).toBe(false);
  });
});

describe("afterSignup", () => {
  it("shows the plans once, to a family made just now on the web", () => {
    expect(afterSignup("created", false)).toBe("/signup/plan");
    expect(afterSignup("exists", false)).toBe("/timeline");
    expect(afterSignup("none", false)).toBe("/timeline");
  });
  it("never shows prices in the iPhone app", () => {
    for (const result of ["created", "exists", "none"] as const) expect(afterSignup(result, true)).not.toBe("/signup/plan");
    expect(afterSignup("created", true)).toBe("/settings/my-family");
  });
});

describe("cleanSignup", () => {
  const good = { personName: " Ida ", familyName: " Jensen ", email: " Ida@Example.com " };
  it("trims, and lowercases the email", () => {
    expect(cleanSignup(good)).toEqual({ ok: true, value: { personName: "Ida", familyName: "Jensen", email: "ida@example.com" } });
  });
  it.each([
    [{ ...good, personName: " " }, "Enter your name"],
    [{ ...good, personName: "x".repeat(61) }, "Keep your name to 60 characters or fewer"],
    [{ ...good, familyName: "" }, "Enter a family name"],
    [{ ...good, email: "ida" }, "Enter a valid email address"],
    [{ ...good, email: { a: 1 } }, "Enter a valid email address"],
    [null, "Enter your name"],
  ])("refuses bad input", (input, error) => {
    expect(cleanSignup(input)).toEqual({ ok: false, error });
  });
});

describe("signupStep", () => {
  it("sends the first time, and again after the pause", () => {
    expect(signupStep({ previousAt: null, lastHour: 0, now: NOW })).toBe("send");
    expect(signupStep({ previousAt: ago(RESEND_AFTER_MS), lastHour: 1, now: NOW })).toBe("send");
  });
  it("does not mail the same address twice within the pause", () => {
    expect(signupStep({ previousAt: ago(RESEND_AFTER_MS - 1), lastHour: 1, now: NOW })).toBe("already-sent");
  });
  it("stops at the hourly ceiling", () => {
    expect(signupStep({ previousAt: null, lastHour: MAX_REQUESTS_PER_HOUR - 1, now: NOW })).toBe("send");
    expect(signupStep({ previousAt: null, lastHour: MAX_REQUESTS_PER_HOUR, now: NOW })).toBe("too-busy");
  });
});

describe("signupExpired", () => {
  it("keeps the answers for a day", () => {
    expect(signupExpired(ago(SIGNUP_TTL_MS), NOW)).toBe(false);
    expect(signupExpired(ago(SIGNUP_TTL_MS + 1), NOW)).toBe(true);
  });
});
