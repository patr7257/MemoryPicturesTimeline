// Invitations by mail: the link's token, what is kept about it, when it works
// and when it may be sent again. The database is behind InviteDb, so all of this
// is tested without one. invite-server.ts has the real lookups, invite-plugin.ts
// the endpoint that signs the person in.
//
// The link holds "<key>.<secret>". The key finds the one row an address has; the
// secret is random and only its hash is kept. A new mail replaces the secret, so
// only the newest invitation works.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

export const INVITE_TTL_DAYS = 7;
export const INVITE_TTL_MS = INVITE_TTL_DAYS * DAY;
// The row outlives the link: an old link then still knows its address and can
// offer the normal login with it filled in.
export const INVITE_KEEP_MS = INVITE_TTL_MS + 30 * DAY;
export const RESEND_AFTER_MS = 2 * MINUTE;
export const MAX_MAILS_PER_DAY = 5;

export const TOO_SOON = "An invitation was sent just now. Wait two minutes before you send it again.";
export const TOO_MANY = "That address has had several invitations today. Try again tomorrow.";
export const ALREADY_IN = "They have logged in already. They can log in with their email address, or with a passkey.";

type Kept = {
  hash: string;
  email: string;
  memberId: string;
  // The family the mail named. Null for someone who is in no family.
  familyId: string | null;
  by: string;
  expiresAt: number;
  usedAt: number | null;
  // When mails went to this address, the last day only.
  sent: number[];
};

export type InvitedMember = { email: string; personName: string; families: { id: string; name: string }[] };

export type InviteDb = {
  read(id: string): Promise<string | null>;
  // Writes only while the row still holds `previous` (null: no row yet).
  // False when someone else was first: this is what makes a link single use.
  write(id: string, value: string, previous: string | null, keepUntil: Date): Promise<boolean>;
  // The login the invitation belongs to; null once it is removed.
  member(memberId: string): Promise<InvitedMember | null>;
};

const TOKEN = /^([\w-]{22})\.([\w-]{43})$/;
// Not JSON on purpose: Better Auth keeps its own sign-in tokens in the same
// table and reads them as JSON, so it can never take an invitation for one.
const PREFIX = "invite1:";

const hashOf = (secret: string): string => createHash("sha256").update(secret).digest("hex");
// Keyed, so nobody can work out the row of an address they know.
const keyOf = (email: string, appSecret: string): string =>
  createHmac("sha256", appSecret).update(`invite:${email}`).digest("base64url").slice(0, 22);
const rowId = (key: string): string => `invite:${key}`;
const encode = (kept: Kept): string => PREFIX + JSON.stringify(kept);

function decode(raw: string | null): Kept | null {
  if (!raw?.startsWith(PREFIX)) return null;
  try {
    return JSON.parse(raw.slice(PREFIX.length)) as Kept;
  } catch {
    return null;
  }
}

function sameHash(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

// Inside a sentence: "Holm" and "The Holm family" both read as "the Holm family".
export function familyLabel(name: string): string {
  return /famil/i.test(name) || /^the\s/i.test(name) ? name.replace(/^The /, "the ") : `the ${name} family`;
}

export type Issued =
  // unsend: the mail did not go out, so it must not count against the limit.
  { ok: true; token: string; unsend: () => Promise<void> } | { ok: false; error: string };

export async function issueInvite(
  db: InviteDb,
  to: { email: string; memberId: string; familyId: string | null; by: string },
  appSecret: string,
  now: number,
): Promise<Issued> {
  const key = keyOf(to.email, appSecret);
  const previous = await db.read(rowId(key));
  const sent = (decode(previous)?.sent ?? []).filter((at) => now - at < DAY);
  if (sent.some((at) => now - at < RESEND_AFTER_MS)) return { ok: false, error: TOO_SOON };
  if (sent.length >= MAX_MAILS_PER_DAY) return { ok: false, error: TOO_MANY };

  const secret = randomBytes(32).toString("base64url");
  const kept: Kept = { ...to, hash: hashOf(secret), expiresAt: now + INVITE_TTL_MS, usedAt: null, sent: [...sent, now] };
  const keepUntil = new Date(now + INVITE_KEEP_MS);
  const value = encode(kept);
  // Two admins at the same moment: the second mail would kill the first link.
  if (!(await db.write(rowId(key), value, previous, keepUntil))) return { ok: false, error: TOO_SOON };
  return {
    ok: true,
    token: `${key}.${secret}`,
    unsend: async () => {
      await db.write(rowId(key), encode({ ...kept, sent }), value, keepUntil);
    },
  };
}

type Known = { email: string; by: string; personName: string; family: { id: string; name: string } | null };
export type OpenedInvite =
  // unknown: made up, damaged, or replaced by a newer mail. Says nothing more.
  | { state: "unknown" }
  // removed: the login is gone, or the person left the family.
  | { state: "removed" }
  | ({ state: "used" | "expired" } & Known)
  // claim uses the link up. True for exactly one caller.
  | ({ state: "ready"; claim: () => Promise<boolean> } & Known);

// Looking changes nothing: mail scanners open links too.
export async function openInvite(db: InviteDb, token: string, now: number): Promise<OpenedInvite> {
  const parts = TOKEN.exec(token);
  if (!parts) return { state: "unknown" };
  const id = rowId(parts[1]);
  const raw = await db.read(id);
  const kept = decode(raw);
  if (!kept || !sameHash(kept.hash, hashOf(parts[2]))) return { state: "unknown" };

  const member = await db.member(kept.memberId);
  if (!member || member.email !== kept.email) return { state: "removed" };
  const family = member.families.find((f) => f.id === kept.familyId) ?? null;
  if (kept.familyId !== null && !family) return { state: "removed" };

  const known: Known = { email: kept.email, by: kept.by, personName: member.personName, family };
  if (kept.usedAt !== null) return { state: "used", ...known };
  if (now >= kept.expiresAt) return { state: "expired", ...known };
  return {
    state: "ready",
    ...known,
    claim: () => db.write(id, encode({ ...kept, usedAt: now }), raw, new Date(kept.expiresAt - INVITE_TTL_MS + INVITE_KEEP_MS)),
  };
}
