"use server";

import { revalidatePath } from "next/cache";
import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db";
import { families, trips } from "@/db/schema";
import { getViewerOrNull } from "@/lib/access";
import { type AdminStore, setFamilyPlanCore, setTripHomeFamilyCore } from "@/lib/admin-actions-core";
import { fail, type ActionResult } from "@/lib/action-result";
import { vacationFits } from "@/lib/quota";
import { familyUsage, peopleIn, vacationsIn } from "@/lib/usage-queries";

const GENERIC = "Something went wrong. Try again.";

const store: AdminStore = {
  async findFamilyForPlan(familyId) {
    const [family] = await getDb().select({ plan: families.plan }).from(families).where(eq(families.id, familyId));
    if (!family) return null;
    const [usages, people, vacations] = await Promise.all([familyUsage([familyId]), peopleIn(familyId), vacationsIn(familyId)]);
    const usage = usages.get(familyId);
    return { plan: family.plan, usedBytes: usage?.usedBytes ?? 0, unmeasured: usage?.unmeasured ?? 0, people, vacations };
  },
  async updatePlan(familyId, planId) {
    await getDb().update(families).set({ plan: planId }).where(eq(families.id, familyId));
  },
  async familyExists(familyId) {
    const rows = await getDb().select({ id: families.id }).from(families).where(eq(families.id, familyId));
    return rows.length > 0;
  },
  async placeTrip(tripId, familyId) {
    return getDb().transaction(async (tx) => {
      const [family] = await tx.select({ plan: families.plan }).from(families).where(eq(families.id, familyId)).for("update");
      if (!vacationFits(family?.plan ?? "free", await vacationsIn(familyId, tx))) return "full" as const;
      const rows = await tx
        .update(trips)
        .set({ familyId })
        .where(and(eq(trips.id, tripId), isNull(trips.familyId)))
        .returning({ id: trips.id });
      return rows.length;
    });
  },
};

// Until payments exist, this is how a family's plan is set.
export async function setFamilyPlan(
  familyId: string,
  planId: string,
): Promise<ActionResult<{ warning: string | null }>> {
  try {
    const res = await setFamilyPlanCore(await getViewerOrNull(), store, familyId, planId);
    if (res.ok) revalidatePath("/", "layout");
    return res;
  } catch (err) {
    console.error("[admin] setFamilyPlan failed", err);
    return fail(GENERIC);
  }
}

// Places a vacation that has no home family yet. It decides storage only, never
// who sees the vacation. Changing an existing home family stays on the vacation's edit form.
export async function setTripHomeFamily(tripId: string, familyId: string): Promise<ActionResult> {
  try {
    const res = await setTripHomeFamilyCore(await getViewerOrNull(), store, tripId, familyId);
    if (res.ok) revalidatePath("/", "layout");
    return res;
  } catch (err) {
    console.error("[admin] setTripHomeFamily failed", err);
    return fail(GENERIC);
  }
}
