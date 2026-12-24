// Server-only reads for /settings/subscription.
import "server-only";

import { and, asc, eq } from "drizzle-orm";

import type { FamilySubscription } from "@/components/subscriptions/SubscriptionSettings";
import { getDb } from "@/db";
import { families, familyPeople, members, people } from "@/db/schema";
import { isSuperAdmin, resolveRole, type Viewer } from "@/lib/access-policy";
import { getVisiblePeople } from "@/lib/family-queries";
import { familyStorageViews } from "@/lib/family-storage";
import { loadFamilyStorage } from "@/lib/family-storage-queries";
import { vacationCounts } from "@/lib/own-family-queries";
import { planOf } from "@/lib/plans";
import { peopleIn, vacationsIn } from "@/lib/usage-queries";

// Who manages a family: its own admins when it runs itself, otherwise the super
// admins, of whom a viewer is only told the ones they may see.
async function adminsOf(viewer: Viewer, familyId: string, selfRun: boolean): Promise<{ id: string; name: string }[]> {
  const db = getDb();
  if (selfRun) {
    return db
      .select({ id: people.id, name: people.name })
      .from(familyPeople)
      .innerJoin(people, eq(people.id, familyPeople.personId))
      .where(and(eq(familyPeople.familyId, familyId), eq(familyPeople.role, "admin")))
      .orderBy(asc(people.name));
  }
  const [logins, visible] = await Promise.all([
    db.select({ email: members.email, role: members.role, personId: members.personId }).from(members),
    getVisiblePeople(viewer),
  ]);
  const ids = new Set(logins.filter((l) => resolveRole(l.email, l.role, process.env) === "super_admin").map((l) => l.personId));
  return visible.filter((p) => ids.has(p.id)).map(({ id, name }) => ({ id, name }));
}

// familyId must be a family the viewer may look at (getFamilyScope).
export async function getFamilySubscription(viewer: Viewer, familyId: string): Promise<FamilySubscription | null> {
  const [row] = await getDb()
    .select({ name: families.name, plan: families.plan, selfRun: families.selfRun })
    .from(families)
    .where(eq(families.id, familyId));
  if (!row) return null;
  const [admins, storage, counts, people, vacations] = await Promise.all([
    adminsOf(viewer, familyId, row.selfRun),
    familyStorageViews([familyId], loadFamilyStorage),
    vacationCounts([familyId]),
    peopleIn(familyId),
    vacationsIn(familyId),
  ]);
  const plan = planOf(row.plan);
  return {
    name: row.name,
    plan: row.plan,
    counts: counts[familyId],
    limits: { people: { used: people, max: plan.maxPeople }, vacations: { used: vacations, max: plan.maxVacations } },
    storage: storage[familyId],
    isAdmin: row.selfRun ? admins.some((a) => a.id === viewer.personId) : isSuperAdmin(viewer),
    admins: admins.map((a) => a.name),
  };
}
