// Reads for the admins of a family that runs itself.
import "server-only";

import { and, asc, count, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { families, familyPeople, members, people, trips } from "@/db/schema";
import type { Viewer } from "@/lib/access-policy";
import type { VacationCount } from "@/lib/family-storage";
import type { MemberStatus } from "@/lib/members";
import { planOf } from "@/lib/plans";

export type OwnFamilyPerson = {
  id: string;
  name: string;
  isAdmin: boolean;
  isSelf: boolean;
  login: { email: string; status: MemberStatus } | null;
};
export type OwnFamily = { id: string; people: OwnFamilyPerson[] };

// The families this viewer runs, with everyone in them. Emails are read only here.
export async function getOwnFamilies(viewer: Viewer): Promise<OwnFamily[]> {
  if (viewer.personId === null) return [];
  const db = getDb();
  const mine = await db
    .select({ id: families.id })
    .from(families)
    .innerJoin(familyPeople, eq(familyPeople.familyId, families.id))
    .where(and(eq(families.selfRun, true), eq(familyPeople.personId, viewer.personId), eq(familyPeople.role, "admin")));
  if (mine.length === 0) return [];
  const rows = await db
    .select({
      familyId: familyPeople.familyId,
      id: people.id,
      name: people.name,
      role: familyPeople.role,
      email: members.email,
      userId: user.id,
    })
    .from(familyPeople)
    .innerJoin(people, eq(people.id, familyPeople.personId))
    .leftJoin(members, eq(members.personId, people.id))
    .leftJoin(user, sql`lower(${user.email}) = ${members.email}`)
    .where(inArray(familyPeople.familyId, mine.map((f) => f.id)))
    .orderBy(asc(people.name));
  return mine.map((f) => {
    const seen = new Map<string, OwnFamilyPerson>();
    for (const row of rows) {
      if (row.familyId !== f.id || seen.has(row.id)) continue;
      seen.set(row.id, {
        id: row.id,
        name: row.name,
        isAdmin: row.role === "admin",
        isSelf: row.id === viewer.personId,
        login: row.email ? { email: row.email, status: row.userId ? "active" : "invited" } : null,
      });
    }
    return { id: f.id, people: Array.from(seen.values()) };
  });
}

// How many vacations the families have, for those on a plan that counts them.
export async function vacationCounts(familyIds: readonly string[]): Promise<Record<string, VacationCount>> {
  if (familyIds.length === 0) return {};
  const list = await getDb()
    .select({ id: families.id, plan: families.plan })
    .from(families)
    .where(inArray(families.id, [...familyIds]));
  const counted = list.filter((f) => planOf(f.plan).maxVacations !== null);
  if (counted.length === 0) return {};
  const rows = await getDb()
    .select({ id: trips.familyId, n: count() })
    .from(trips)
    .where(inArray(trips.familyId, counted.map((f) => f.id)))
    .groupBy(trips.familyId);
  const used = new Map(rows.map((x) => [x.id, Number(x.n)]));
  const out: Record<string, VacationCount> = {};
  for (const f of counted) {
    const { maxVacations, maxPhotosPerVacation } = planOf(f.plan);
    if (maxVacations !== null) out[f.id] = { used: used.get(f.id) ?? 0, max: maxVacations, photosPerVacation: maxPhotosPerVacation };
  }
  return out;
}
