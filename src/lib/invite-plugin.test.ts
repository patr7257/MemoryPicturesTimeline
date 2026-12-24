import { betterAuth } from "better-auth";
import { memoryAdapter } from "better-auth/adapters/memory";
import { magicLink } from "better-auth/plugins";
import { beforeEach, describe, expect, it } from "vitest";

import { INVITE_TTL_MS, issueInvite, openInvite } from "./invite";
import { fakeInviteDb } from "./invite-fake";
import { inviteLink, type InviteAnswer } from "./invite-plugin";

const ORIGIN = "https://app.example";
const HOLM = { id: "fam-1", name: "Holm" };
const IDA = "ida@example.com";

type Row = Record<string, unknown>;
let fake: ReturnType<typeof fakeInviteDb>;
let tables: { user: Row[]; session: Row[]; account: Row[]; verification: Row[] };
let auth: ReturnType<typeof makeAuth>;
let now: number;

// The real endpoint inside a real Better Auth, on tables in memory.
function makeAuth() {
  return betterAuth({
    baseURL: ORIGIN,
    secret: "a-secret-only-for-this-test-0123456789",
    database: memoryAdapter(tables),
    rateLimit: { enabled: false },
    // Better Auth switches these checks off in tests; here they are the point.
    advanced: { disableOriginCheck: false, disableCSRFCheck: false },
    plugins: [
      magicLink({ sendMagicLink: async () => {} }),
      inviteLink((token) => openInvite(fake.db, token, now)),
    ],
  });
}

beforeEach(() => {
  fake = fakeInviteDb();
  fake.people.set("m1", { email: IDA, personName: "Ida", families: [HOLM] });
  fake.people.set("m2", { email: "bo@example.com", personName: "Bo", families: [HOLM] });
  tables = { user: [], session: [], account: [], verification: [] };
  now = Date.now();
  auth = makeAuth();
});

async function invite(memberId = "m1"): Promise<string> {
  const email = fake.people.get(memberId)!.email;
  const res = await issueInvite(fake.db, { email, memberId, familyId: HOLM.id, by: "Anna" }, "s", now);
  if (!res.ok) throw new Error(res.error);
  return res.token;
}

async function press(body: Row, { cookie, origin = ORIGIN }: { cookie?: string; origin?: string } = {}) {
  const res = await auth.handler(
    new Request(`${ORIGIN}/api/auth/invite/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json", origin, ...(cookie ? { cookie } : {}) },
      body: JSON.stringify(body),
    }),
  );
  const set = res.headers.getSetCookie();
  return {
    status: res.status,
    answer: (await res.json().catch(() => null)) as InviteAnswer | null,
    set,
    cookie: set.map((c) => c.split(";")[0]).join("; "),
  };
}
const whoIs = async (cookie: string) => (await auth.api.getSession({ headers: new Headers({ cookie }) }))?.user.email ?? null;

describe("pressing Join", () => {
  it("signs in the invited address, names the account and opens the right family", async () => {
    const res = await press({ token: await invite() });
    expect(res.answer).toEqual({ ok: true });
    expect(await whoIs(res.cookie)).toBe(IDA);
    expect(tables.user).toMatchObject([{ email: IDA, name: "Ida", emailVerified: true }]);
    expect(res.set.find((c) => c.startsWith("vt.family="))).toMatch(/^vt\.family=fam-1;.*HttpOnly/i);
  });

  it("signs in an address that has an account already, without a second one", async () => {
    await press({ token: await invite() });
    now += 5 * 60 * 1000;
    await press({ token: await invite() });
    expect(tables.user).toHaveLength(1);
  });

  it("works once", async () => {
    const token = await invite();
    await press({ token });
    const again = await press({ token });
    expect(again.answer).toEqual({ ok: false, reason: "used" });
    expect(again.set).toEqual([]);
    expect(tables.session).toHaveLength(1);
  });

  it("gives one session to two presses at the same moment", async () => {
    const token = await invite();
    const both = await Promise.all([press({ token }), press({ token })]);
    expect(both.filter((r) => r.answer?.ok)).toHaveLength(1);
    expect(tables.session).toHaveLength(1);
  });

  it("refuses a removed member, an expired link and a made-up one", async () => {
    const token = await invite();
    now += INVITE_TTL_MS;
    expect((await press({ token })).answer).toEqual({ ok: false, reason: "expired" });
    now -= INVITE_TTL_MS;
    fake.people.delete("m1");
    expect((await press({ token })).answer).toEqual({ ok: false, reason: "removed" });
    for (const bad of ["nonsense", "", undefined, { a: 1 }]) {
      expect((await press({ token: bad })).answer).toEqual({ ok: false, reason: "unknown" });
    }
    expect(tables.user).toEqual([]);
    expect(tables.session).toEqual([]);
  });

  it("takes no address and no destination from the request", async () => {
    const res = await press({ token: await invite(), email: "bo@example.com", familyId: "fam-9" });
    expect(await whoIs(res.cookie)).toBe(IDA);
    expect(res.set.join()).not.toContain("fam-9");
    const away = await press({ token: "nonsense", callbackURL: "https://evil.example" });
    expect(away.status).toBe(403);
  });

  it("is refused from another site, and does not use the link up", async () => {
    const token = await invite();
    const res = await press({ token }, { origin: "https://evil.example" });
    expect(res.status).toBe(403);
    expect(tables.session).toEqual([]);
    expect((await press({ token })).answer).toEqual({ ok: true });
  });

  it("is a POST only, so opening an address never signs anyone in", async () => {
    const res = await auth.handler(new Request(`${ORIGIN}/api/auth/invite/accept?token=${await invite()}`));
    expect(res.status).toBe(404);
    expect(tables.session).toEqual([]);
  });

  it("leaves an account with an unproved address to the mail login, link unspent", async () => {
    tables.user.push({ id: "u1", email: IDA, name: "", emailVerified: false, createdAt: new Date(), updatedAt: new Date() });
    const token = await invite();
    expect((await press({ token })).answer).toEqual({ ok: false, reason: "login" });
    expect(tables.session).toEqual([]);
    expect((await openInvite(fake.db, token, now)).state).toBe("ready");
  });
});

describe("pressing Join while someone is logged in", () => {
  it("asks before it replaces another account, link unspent", async () => {
    const bo = await press({ token: await invite("m2") });
    const token = await invite();
    const res = await press({ token }, { cookie: bo.cookie });
    expect(res.answer).toEqual({ ok: false, reason: "other-account" });
    expect(await whoIs(bo.cookie)).toBe("bo@example.com");
    expect((await openInvite(fake.db, token, now)).state).toBe("ready");
  });

  it("switches when told to, and ends the other session", async () => {
    const bo = await press({ token: await invite("m2") });
    const res = await press({ token: await invite(), switchAccount: true }, { cookie: bo.cookie });
    expect(await whoIs(res.cookie)).toBe(IDA);
    expect(await whoIs(bo.cookie)).toBeNull();
  });

  it("keeps the session of the invited person themselves", async () => {
    const first = await press({ token: await invite() });
    now += 5 * 60 * 1000;
    const res = await press({ token: await invite() }, { cookie: first.cookie });
    expect(res.answer).toEqual({ ok: true });
    expect(tables.session).toHaveLength(1);
    expect(await whoIs(first.cookie)).toBe(IDA);
  });
});
