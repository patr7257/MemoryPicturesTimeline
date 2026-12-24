// Invitations against the database. They live in Better Auth's own
// "verification" table, which already holds short-lived sign-in secrets and is
// swept by Better Auth once a row is past its date.
import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { session, user, verification } from "@/db/auth-schema";
import { families, familyPeople, members, people } from "@/db/schema";
import { inviteUrl } from "@/lib/app-shell";
import { sendInviteEmail } from "@/lib/email";
import { ALREADY_IN, familyLabel, issueInvite, openInvite, type InviteDb, type InvitedMember, type OpenedInvite } from "@/lib/invite";
import { buildLoginUrl } from "@/lib/members";

async function invitedMember(memberId: string): Promise<InvitedMember | null> {
  const db = getDb();
  const [row] = await db
    .select({ email: members.email, personId: members.personId, personName: people.name })
    .from(members)
    .innerJoin(people, eq(people.id, members.personId))
    .where(eq(members.id, memberId));
  if (!row) return null;
  const list = await db
    .select({ id: families.id, name: families.name })
    .from(familyPeople)
    .innerJoin(families, eq(families.id, familyPeople.familyId))
    .where(eq(familyPeople.personId, row.personId))
    .orderBy(asc(families.name));
  return { email: row.email, personName: row.personName, families: list };
}

const inviteDb: InviteDb = {
  async read(id) {
    const [row] = await getDb().select({ value: verification.value }).from(verification).where(eq(verification.id, id));
    return row?.value ?? null;
  },
  // One statement each, so two at the same moment cannot both succeed.
  async write(id, value, previous, expiresAt) {
    const db = getDb();
    const rows =
      previous === null
        ? await db
            .insert(verification)
            .values({ id, identifier: id, value, expiresAt })
            .onConflictDoNothing({ target: verification.id })
            .returning({ id: verification.id })
        : await db
            .update(verification)
            .set({ value, expiresAt })
            .where(and(eq(verification.id, id), eq(verification.value, previous)))
            .returning({ id: verification.id });
    return rows.length === 1;
  },
  member: invitedMember,
};

export const findInvite = (token: string): Promise<OpenedInvite> => openInvite(inviteDb, token, Date.now());

// A login that existed before this invitation (someone removed and invited
// again) counts only while it has a session: removing ended them all.
async function hasSignedIn(memberId: string): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: user.id })
    .from(members)
    .innerJoin(user, sql`lower(${user.email}) = ${members.email}`)
    .leftJoin(session, eq(session.userId, user.id))
    .where(and(eq(members.id, memberId), sql`(${user.createdAt} >= ${members.createdAt} or ${session.id} is not null)`))
    .limit(1);
  return row !== undefined;
}

// Mails the invitation. familyId: the family it is for; without one, the first
// of the person's families. again: only for someone who has not logged in yet.
export async function sendInvite(input: {
  memberId: string;
  by: string;
  familyId?: string;
  again?: boolean;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const notSent = { ok: false, error: "The mail could not be sent" } as const;
  try {
    const member = await invitedMember(input.memberId);
    if (!member) return { ok: false, error: "That member no longer exists" };
    if (input.again && (await hasSignedIn(input.memberId))) return { ok: false, error: ALREADY_IN };
    const baseUrl = process.env.BETTER_AUTH_URL;
    const loginUrl = buildLoginUrl(baseUrl);
    if (!baseUrl || !loginUrl) {
      console.warn("[invite] BETTER_AUTH_URL not set, mail not sent");
      return notSent;
    }
    const family = (input.familyId ? member.families.find((f) => f.id === input.familyId) : member.families[0]) ?? null;
    const by = input.by.trim() || "Someone in your family";
    const issued = await issueInvite(
      inviteDb,
      { email: member.email, memberId: input.memberId, familyId: family?.id ?? null, by },
      process.env.BETTER_AUTH_SECRET ?? "",
      Date.now(),
    );
    if (!issued.ok) return issued;
    const sent = await sendInviteEmail(member.email, {
      by,
      family: family ? familyLabel(family.name) : null,
      url: inviteUrl(issued.token, baseUrl),
      loginUrl,
    });
    if (sent) return { ok: true };
    await issued.unsend();
    return notSent;
  } catch (err) {
    // The name only: a database error can carry the row, and with it the address.
    console.error("[invite] send failed", err instanceof Error ? err.name : "error");
    return notSent;
  }
}
