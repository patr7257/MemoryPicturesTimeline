"use server";

// Actions for the admins of a family that runs itself (public sign-up). The
// families super admins run have their own actions in family.ts.
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { session, user } from "@/db/auth-schema";
import { families, familyPeople, members, people, pushSubscriptions } from "@/db/schema";
import { getViewerOrNull } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import { fail, type ActionResult, type Refusal } from "@/lib/action-result";
import { cleanFamilyName, isUuid } from "@/lib/family-admin";
import { dropSharesOnLeaving } from "@/lib/family-leave";
import { FAMILY_FULL, familyChangeAllowed } from "@/lib/home-family";
import { sendInvite } from "@/lib/invite-server";
import { isValidEmail, normalizeEmail } from "@/lib/members";
import { announceJoined } from "@/lib/notifications/announce";
import { decideRemove, decideRole, NOT_FAMILY_ADMIN, PERSON_GONE, type FamilyMemberFacts, type FamilyRole } from "@/lib/own-family";
import { planOf } from "@/lib/plans";
import { PERSON_NAME_MAX } from "@/lib/signup";

const GENERIC = "Something went wrong. Try again.";
const EMAIL_TAKEN = "That email address cannot be invited. It may already have an account.";

type Tx = Parameters<Parameters<ReturnType<typeof getDb>["transaction"]>[0]>[0];

// Runs write with the family row locked, once the viewer is known to be one of
// its admins. The lock keeps two admins from removing each other at once.
async function asAdmin<T extends object>(
  familyId: string,
  write: (tx: Tx, viewer: Viewer, list: FamilyMemberFacts[], plan: string) => Promise<({ ok: true } & T) | Refusal>,
): Promise<ActionResult<T>> {
  const viewer = await getViewerOrNull();
  if (!viewer?.personId || !isUuid(familyId)) return fail(NOT_FAMILY_ADMIN);
  try {
    const result = await getDb().transaction(async (tx) => {
      const [family] = await tx
        .select({ id: families.id, plan: families.plan })
        .from(families)
        .where(and(eq(families.id, familyId), eq(families.selfRun, true)))
        .for("update");
      if (!family) return fail(NOT_FAMILY_ADMIN);
      const rows = await tx
        .select({ personId: familyPeople.personId, role: familyPeople.role, email: members.email })
        .from(familyPeople)
        .leftJoin(members, eq(members.personId, familyPeople.personId))
        .where(eq(familyPeople.familyId, familyId));
      const list = rows.map((r) => ({ personId: r.personId, role: r.role, hasLogin: r.email !== null }));
      if (!list.some((m) => m.personId === viewer.personId && m.role === "admin")) return fail(NOT_FAMILY_ADMIN);
      return write(tx, viewer, list, family.plan);
    });
    if (result.ok) revalidatePath("/", "layout");
    return result;
  } catch (err) {
    console.error("[own-family] write failed", err instanceof Error ? err.name : "error");
    return fail(GENERIC);
  }
}

export async function renameOwnFamily(familyId: string, name: string): Promise<ActionResult> {
  const clean = cleanFamilyName(name);
  if (!clean.ok) return fail(clean.error);
  return asAdmin(familyId, async (tx) => {
    await tx.update(families).set({ name: clean.name }).where(eq(families.id, familyId));
    return { ok: true };
  });
}

// email is optional: a small child can be tagged without a login.
export async function addToOwnFamily(input: {
  familyId: string;
  name: string;
  email: string;
}): Promise<ActionResult<{ mailSent: boolean | null }>> {
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  if (!name) return fail("Name is required");
  if (name.length > PERSON_NAME_MAX) return fail(`Keep the name to ${PERSON_NAME_MAX} characters or fewer`);
  const email = normalizeEmail(input.email);
  if (email && !isValidEmail(email)) return fail("Enter a valid email address");
  const added = await asAdmin<{ memberId: string | null; inviter: string }>(input.familyId, async (tx, viewer, list, plan) => {
    const ids = Array.from(new Set(list.map((m) => m.personId)));
    if (!familyChangeAllowed(ids, [...ids, "new-person"], planOf(plan).maxPeople)) {
      return fail(FAMILY_FULL, { limit: { kind: "people", familyId: input.familyId } });
    }
    if (email) {
      const [taken] = await tx.select({ id: members.id }).from(members).where(eq(members.email, email));
      if (taken) return fail(EMAIL_TAKEN);
    }
    const [person] = await tx.insert(people).values({ name, selfRun: true }).returning({ id: people.id });
    await tx.insert(familyPeople).values({ familyId: input.familyId, personId: person.id });
    announceJoined(input.familyId, [person.id]);
    if (!email) return { ok: true, memberId: null, inviter: viewer.name };
    const [login] = await tx
      .insert(members)
      .values({ email, personId: person.id, invitedBy: viewer.userId })
      .returning({ id: members.id });
    return { ok: true, memberId: login.id, inviter: viewer.name };
  });
  if (!added.ok) return added;
  if (!added.memberId) return { ok: true, mailSent: null };
  const sent = await sendInvite({ memberId: added.memberId, by: added.inviter, familyId: input.familyId });
  return { ok: true, mailSent: sent.ok };
}

// Invites someone already in the family who has no login yet, or sends the
// invitation again (email may then be empty) while they have not logged in.
export async function inviteInOwnFamily(input: {
  familyId: string;
  personId: string;
  email: string;
}): Promise<ActionResult> {
  const email = normalizeEmail(input?.email);
  const done = await asAdmin<{ memberId: string; inviter: string; again: boolean }>(input.familyId, async (tx, viewer, list) => {
    const target = list.find((m) => m.personId === input.personId);
    if (!target) return fail(PERSON_GONE);
    const [login] = await tx.select({ id: members.id }).from(members).where(eq(members.personId, target.personId));
    if (login) return { ok: true, memberId: login.id, inviter: viewer.name, again: true };
    if (!isValidEmail(email)) return fail("Enter a valid email address");
    const inserted = await tx
      .insert(members)
      .values({ email, personId: target.personId, invitedBy: viewer.userId })
      .onConflictDoNothing({ target: members.email })
      .returning({ id: members.id });
    if (inserted.length === 0) return fail(EMAIL_TAKEN);
    return { ok: true, memberId: inserted[0].id, inviter: viewer.name, again: false };
  });
  if (!done.ok) return done;
  const sent = await sendInvite({ memberId: done.memberId, by: done.inviter, familyId: input.familyId, again: done.again });
  if (sent.ok || done.again) return sent;
  return fail(`They can log in, but no invitation went out. ${sent.error}`);
}

export async function setOwnFamilyRole(familyId: string, personId: string, role: FamilyRole): Promise<ActionResult> {
  if (role !== "admin" && role !== "member") return fail("Choose a role");
  return asAdmin<object>(familyId, async (tx, _viewer, list) => {
    const decision = decideRole(list, personId, role);
    if (!decision.ok) return decision;
    await tx
      .update(familyPeople)
      .set({ role })
      .where(and(eq(familyPeople.familyId, familyId), eq(familyPeople.personId, personId)));
    return { ok: true };
  });
}

// Takes the person out of the family. Without another family their login ends
// at once; their tags and the photos they uploaded stay with the vacations, what
// was only shared with them does not.
export async function removeFromOwnFamily(familyId: string, personId: string): Promise<ActionResult> {
  return asAdmin<object>(familyId, async (tx, viewer, list) => {
    const decision = decideRemove(list, personId, viewer.personId);
    if (!decision.ok) return decision;
    await tx
      .delete(familyPeople)
      .where(and(eq(familyPeople.familyId, familyId), eq(familyPeople.personId, personId)));
    await dropSharesOnLeaving(tx, [{ familyId, personId }]);
    const [elsewhere] = await tx
      .select({ id: familyPeople.familyId })
      .from(familyPeople)
      .where(eq(familyPeople.personId, personId))
      .limit(1);
    if (elsewhere) return { ok: true };
    const logins = await tx.delete(members).where(eq(members.personId, personId)).returning({ email: members.email });
    for (const login of logins) {
      const users = await tx.select({ id: user.id }).from(user).where(sql`lower(${user.email}) = ${login.email}`);
      for (const u of users) {
        await tx.delete(session).where(eq(session.userId, u.id));
        await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, u.id));
      }
    }
    return { ok: true };
  });
}
