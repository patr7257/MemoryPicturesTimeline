// Public sign-up against the database. The form stores a request and mails a
// sign-in link; nothing exists until that link is opened, which proves the
// address. Then completeSignup creates the family, its first person (an admin)
// and the login in one transaction.
import "server-only";

import { count, eq, gte } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { families, familyPeople, members, people, signupRequests } from "@/db/schema";
import { signupExpired, signupStep, type Signup, type SignupStep } from "@/lib/signup";

export async function storeSignup(value: Signup, now = new Date()): Promise<SignupStep> {
  const db = getDb();
  const [[previous], [recent]] = await Promise.all([
    db.select({ at: signupRequests.createdAt }).from(signupRequests).where(eq(signupRequests.email, value.email)),
    db
      .select({ n: count() })
      .from(signupRequests)
      .where(gte(signupRequests.createdAt, new Date(now.getTime() - 60 * 60 * 1000))),
  ]);
  const step = signupStep({ previousAt: previous?.at ?? null, lastHour: Number(recent?.n ?? 0), now });
  if (step !== "send") return step;
  const row = { personName: value.personName, familyName: value.familyName, createdAt: now };
  await db
    .insert(signupRequests)
    .values({ email: value.email, ...row })
    .onConflictDoUpdate({ target: signupRequests.email, set: row });
  return step;
}

async function freshRequest(email: string) {
  const row = await getDb().query.signupRequests.findFirst({ where: eq(signupRequests.email, email) });
  return row && !signupExpired(row.createdAt, new Date()) ? row : null;
}

export const hasPendingSignup = async (email: string): Promise<boolean> =>
  (await freshRequest(email.toLowerCase())) !== null;

// "none": this login never asked to sign up, or too long ago.
// "exists": the address got a login meanwhile (an invite, or the link opened twice).
export async function completeSignup(login: { id: string; email: string }): Promise<"created" | "exists" | "none"> {
  const email = login.email.toLowerCase();
  const request = await freshRequest(email);
  if (!request) return "none";
  return getDb().transaction(async (tx) => {
    const [person] = await tx
      .insert(people)
      .values({ name: request.personName, selfRun: true })
      .returning({ id: people.id });
    const [member] = await tx
      .insert(members)
      .values({ email, personId: person.id })
      .onConflictDoNothing({ target: members.email })
      .returning({ id: members.id });
    await tx.delete(signupRequests).where(eq(signupRequests.email, email));
    if (!member) {
      await tx.delete(people).where(eq(people.id, person.id));
      return "exists";
    }
    const [family] = await tx
      .insert(families)
      .values({ name: request.familyName, selfRun: true })
      .returning({ id: families.id });
    await tx.insert(familyPeople).values({ familyId: family.id, personId: person.id, role: "admin" });
    await tx.update(user).set({ name: request.personName }).where(eq(user.id, login.id));
    return "created";
  });
}
