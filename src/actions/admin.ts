"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";

import { getDb } from "@/db";
import { families, trips } from "@/db/schema";
import { getAdminOrNull } from "@/lib/access";
import { fail, type ActionResult } from "@/lib/action-result";
import { decidePlanChange } from "@/lib/admin-stats";
import { isUuid } from "@/lib/family-admin";
import { isPlanId } from "@/lib/plans";
import { familyUsage } from "@/lib/usage-queries";

const NOT_ADMIN = "Only a super admin can do this";
const GENERIC = "Something went wrong. Try again.";

// Until payments exist, this is how a family's plan is set.
export async function setFamilyPlan(
  familyId: string,
  planId: string,
): Promise<ActionResult<{ warning: string | null }>> {
  try {
    if (!(await getAdminOrNull())) return fail(NOT_ADMIN);
    if (!isUuid(familyId)) return fail("Unknown family");
    if (!isPlanId(planId)) return fail("Unknown plan");
    const db = getDb();
    const [family] = await db.select({ plan: families.plan }).from(families).where(eq(families.id, familyId));
    if (!family) return fail("Unknown family");
    const current = isPlanId(family.plan) ? family.plan : "free";
    const usage = (await familyUsage([familyId])).get(familyId);
    const decision = decidePlanChange(
      { planId: current, usedBytes: usage?.usedBytes ?? 0, unmeasured: usage?.unmeasured ?? 0 },
      planId,
    );
    if (!decision.ok) return fail(decision.error);
    await db.update(families).set({ plan: planId }).where(eq(families.id, familyId));
    revalidatePath("/", "layout");
    return { ok: true, warning: decision.warning };
  } catch (err) {
    console.error("[admin] setFamilyPlan failed", err);
    return fail(GENERIC);
  }
}

// Places a vacation in its home family. It decides storage only, never who sees it.
export async function setTripHomeFamily(tripId: string, familyId: string): Promise<ActionResult> {
  try {
    if (!(await getAdminOrNull())) return fail(NOT_ADMIN);
    if (!isUuid(tripId) || !isUuid(familyId)) return fail("Unknown vacation or family");
    const db = getDb();
    const [family] = await db.select({ id: families.id }).from(families).where(eq(families.id, familyId));
    if (!family) return fail("Unknown family");
    const updated = await db.update(trips).set({ familyId }).where(eq(trips.id, tripId)).returning({ id: trips.id });
    if (updated.length === 0) return fail("Unknown vacation or family");
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (err) {
    console.error("[admin] setTripHomeFamily failed", err);
    return fail(GENERIC);
  }
}
