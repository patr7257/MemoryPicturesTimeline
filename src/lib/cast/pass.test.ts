import { describe, expect, it } from "vitest";

import { PASS_LIFETIME_MS, readPass, signPass, viewerKey } from "./pass";

const SECRET = "test-secret-one";
const NOW = new Date("2026-12-22T10:00:00.000Z");
const after = (ms: number): Date => new Date(NOW.getTime() + ms);

const payloadOf = (pass: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(pass.split(".")[0], "base64url").toString("utf8")) as Record<string, unknown>;
const withPayload = (pass: string, change: Record<string, unknown>): string => {
  const payload = Buffer.from(JSON.stringify({ ...payloadOf(pass), ...change })).toString("base64url");
  return `${payload}.${pass.split(".")[1]}`;
};

describe("signPass and readPass", () => {
  it("round trips the user id and the expiry, 12 hours later in UTC", () => {
    const { pass, expiresAt } = signPass("user-1", SECRET, NOW);
    expect(expiresAt).toBe("2026-12-22T22:00:00.000Z");
    expect(readPass(pass, SECRET, NOW)).toEqual({ userId: "user-1", expiresAt });
  });

  it("works until the last millisecond and is expired at exactly 12 hours", () => {
    const { pass } = signPass("user-1", SECRET, NOW);
    expect(PASS_LIFETIME_MS).toBe(12 * 60 * 60 * 1000);
    expect(readPass(pass, SECRET, after(PASS_LIFETIME_MS - 1))).not.toBeNull();
    expect(readPass(pass, SECRET, after(PASS_LIFETIME_MS))).toBeNull();
  });

  it("refuses a changed payload: another user, a later expiry", () => {
    const { pass } = signPass("user-1", SECRET, NOW);
    expect(payloadOf(pass)).toMatchObject({ sub: "user-1" });
    expect(readPass(withPayload(pass, { sub: "user-2" }), SECRET, NOW)).toBeNull();
    expect(readPass(withPayload(pass, { exp: after(PASS_LIFETIME_MS * 9).getTime() }), SECRET, NOW)).toBeNull();
  });

  it("refuses a signature changed at any position, the last character included", () => {
    const { pass } = signPass("user-1", SECRET, NOW);
    const start = pass.indexOf(".") + 1;
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    for (let i = start; i < pass.length; i++) {
      for (const c of alphabet) {
        if (pass[i] === c) continue;
        expect(readPass(pass.slice(0, i) + c + pass.slice(i + 1), SECRET, NOW)).toBeNull();
      }
    }
  });

  it("refuses a pass signed with another secret", () => {
    const { pass } = signPass("user-1", "test-secret-two", NOW);
    expect(readPass(pass, SECRET, NOW)).toBeNull();
  });

  it("refuses garbage and an empty pass", () => {
    const { pass } = signPass("user-1", SECRET, NOW);
    const [payload, signature] = pass.split(".");
    for (const bad of ["", ".", "..", "abc", "a.b", payload, `${payload}.`, `.${signature}`, `${pass}.x`, `${pass} `, "æ.ø"]) {
      expect(readPass(bad, SECRET, NOW), bad).toBeNull();
    }
  });

  it("never works without a secret", () => {
    const { pass } = signPass("user-1", SECRET, NOW);
    expect(() => signPass("user-1", "", NOW)).toThrow();
    expect(readPass(pass, "", NOW)).toBeNull();
  });
});

describe("viewerKey", () => {
  it("is stable per person, differs between people and secrets, and hides the id", () => {
    const key = viewerKey("user-1", SECRET);
    expect(viewerKey("user-1", SECRET)).toBe(key);
    expect(viewerKey("user-2", SECRET)).not.toBe(key);
    expect(viewerKey("user-1", "test-secret-two")).not.toBe(key);
    expect(key).not.toContain("user-1");
  });
});
