import { beforeEach, describe, expect, it } from "vitest";

import { familyLabel, INVITE_TTL_MS, issueInvite, MAX_MAILS_PER_DAY, openInvite, RESEND_AFTER_MS, TOO_MANY, TOO_SOON } from "./invite";
import { fakeInviteDb } from "./invite-fake";

const NOW = Date.UTC(2027, 0, 5, 12, 0, 0);
const SECRET = "app-secret";
const HOLM = { id: "fam-1", name: "Holm" };
const ida = { email: "ida@example.com", memberId: "m1", familyId: HOLM.id, by: "Anna" };

let fake: ReturnType<typeof fakeInviteDb>;
beforeEach(() => {
  fake = fakeInviteDb();
  fake.people.set("m1", { email: ida.email, personName: "Ida", families: [HOLM] });
});

async function issue(at = NOW, to: Parameters<typeof issueInvite>[1] = ida) {
  const res = await issueInvite(fake.db, to, SECRET, at);
  if (!res.ok) throw new Error(res.error);
  return res;
}
const open = (token: string, at = NOW) => openInvite(fake.db, token, at);

describe("an invitation link", () => {
  it("knows who invited whom to what", async () => {
    const { token } = await issue();
    expect(await open(token)).toMatchObject({ state: "ready", email: ida.email, by: "Anna", personName: "Ida", family: HOLM });
  });

  it("is stored only as a hash", async () => {
    const { token } = await issue();
    const stored = JSON.stringify([...fake.rows]);
    expect(stored).not.toContain(token);
    expect(stored).not.toContain(token.split(".")[1]);
  });

  it("holds no address", async () => {
    const { token } = await issue();
    expect(token).toMatch(/^[\w-]{22}\.[\w-]{43}$/);
  });

  it("stays usable however often it is opened", async () => {
    const { token } = await issue();
    await open(token);
    await open(token);
    expect((await open(token)).state).toBe("ready");
  });

  it("can be claimed once, also by two at the same moment", async () => {
    const { token } = await issue();
    const [a, b] = await Promise.all([open(token), open(token)]);
    if (a.state !== "ready" || b.state !== "ready") throw new Error("not ready");
    expect((await Promise.all([a.claim(), b.claim()])).filter(Boolean)).toHaveLength(1);
    expect(await open(token)).toMatchObject({ state: "used", email: ida.email });
  });

  it("lasts seven days, and then still knows the address", async () => {
    const { token } = await issue();
    expect((await open(token, NOW + INVITE_TTL_MS - 1)).state).toBe("ready");
    expect(await open(token, NOW + INVITE_TTL_MS)).toMatchObject({ state: "expired", email: ida.email });
  });

  it("is dead once the login is removed, or belongs to another address", async () => {
    const { token } = await issue();
    fake.people.set("m1", { email: "other@example.com", personName: "Ida", families: [HOLM] });
    expect(await open(token)).toEqual({ state: "removed" });
    fake.people.delete("m1");
    expect(await open(token)).toEqual({ state: "removed" });
  });

  it("is dead once the person left that family, also when they are in another", async () => {
    const { token } = await issue();
    fake.people.set("m1", { email: ida.email, personName: "Ida", families: [{ id: "fam-2", name: "Berg" }] });
    expect(await open(token)).toEqual({ state: "removed" });
  });

  it("stays dead when the same address is invited anew", async () => {
    const { token } = await issue();
    fake.people.delete("m1");
    fake.people.set("m2", { email: ida.email, personName: "Ida", families: [HOLM] });
    expect(await open(token)).toEqual({ state: "removed" });
    const next = await issue(NOW + RESEND_AFTER_MS, { ...ida, memberId: "m2" });
    expect(await open(token)).toEqual({ state: "unknown" });
    expect((await open(next.token)).state).toBe("ready");
  });

  it("works for someone in no family", async () => {
    fake.people.set("m1", { email: ida.email, personName: "Ida", families: [] });
    const { token } = await issue(NOW, { ...ida, familyId: null });
    expect(await open(token)).toMatchObject({ state: "ready", family: null });
  });

  it("says nothing about a tampered or made-up token", async () => {
    const { token } = await issue();
    const [key, secret] = token.split(".");
    const flipped = (secret[0] === "A" ? "B" : "A") + secret.slice(1);
    const hash = JSON.parse([...fake.rows.values()][0].slice("invite1:".length)).hash as string;
    for (const bad of [`${key}.${flipped}`, `${"x".repeat(22)}.${secret}`, `${key}.${hash.slice(0, 43)}`, key, secret, "", "invite:x", `${token}x`]) {
      expect(await open(bad)).toEqual({ state: "unknown" });
    }
  });

  it("does not trust a row it did not write", async () => {
    const { token } = await issue();
    const [id] = [...fake.rows.keys()];
    fake.rows.set(id, JSON.stringify({ email: ida.email }));
    expect(await open(token)).toEqual({ state: "unknown" });
  });

  // Better Auth reads the rows of its own sign-in links as JSON.
  it("cannot be read as a sign-in link", async () => {
    await issue();
    expect(() => JSON.parse([...fake.rows.values()][0])).toThrow();
  });
});

describe("sending again", () => {
  it("replaces the older link", async () => {
    const first = await issue();
    const second = await issue(NOW + RESEND_AFTER_MS);
    expect(await open(first.token)).toEqual({ state: "unknown" });
    expect((await open(second.token)).state).toBe("ready");
  });

  it("waits two minutes", async () => {
    await issue();
    expect(await issueInvite(fake.db, ida, SECRET, NOW + RESEND_AFTER_MS - 1)).toEqual({ ok: false, error: TOO_SOON });
  });

  it("stops after a day's worth, also when the login was removed and made again", async () => {
    for (let i = 0; i < MAX_MAILS_PER_DAY; i++) await issue(NOW + i * RESEND_AFTER_MS, { ...ida, memberId: `m${i}` });
    const later = NOW + MAX_MAILS_PER_DAY * RESEND_AFTER_MS;
    expect(await issueInvite(fake.db, ida, SECRET, later)).toEqual({ ok: false, error: TOO_MANY });
    expect((await issueInvite(fake.db, ida, SECRET, NOW + 25 * 60 * 60 * 1000)).ok).toBe(true);
  });

  it("does not count a mail that never went out", async () => {
    const first = await issue();
    await first.unsend();
    expect((await issueInvite(fake.db, ida, SECRET, NOW + 1)).ok).toBe(true);
  });

  it("lets only one of two admins through at the same moment", async () => {
    const both = await Promise.all([issueInvite(fake.db, ida, SECRET, NOW), issueInvite(fake.db, ida, SECRET, NOW)]);
    expect(both.filter((r) => r.ok)).toHaveLength(1);
  });
});

describe("familyLabel", () => {
  it.each([
    ["Holm", "the Holm family"],
    ["The Holm family", "the Holm family"],
    ["Familien Holm", "Familien Holm"],
    ["The Holms", "The Holms"],
    ["Theodor", "the Theodor family"],
  ])("%s reads as %s", (name, label) => expect(familyLabel(name)).toBe(label));
});
