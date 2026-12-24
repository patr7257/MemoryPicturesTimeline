// Who may use what, looked up. The rules are pure: features.ts and person-access.ts.
import "server-only";

import { cache } from "react";
import { cookies, headers } from "next/headers";
import { eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { families, familyPeople, members } from "@/db/schema";
import type { Viewer } from "@/lib/access-policy";
import { fail, type Refusal } from "@/lib/action-result";
import { isAppUserAgent } from "@/lib/app-shell";
import { featureRefusal, mayUseFeature, type FeatureId } from "@/lib/features";
import { boughtPersonPlans } from "@/lib/payments";
import { effectivePersonAccess, type PersonAccess } from "@/lib/person-access";
import { PREVIEW_COOKIE, previewPlan } from "@/lib/plan-preview";
import { PERSON_PLANS_ENFORCED } from "@/lib/plans";
import { lockedOffers, type LockedOffers } from "@/lib/upgrade";
import { plansOf } from "@/lib/usage-queries";

const preview = async () => previewPlan(process.env.NODE_ENV, (await cookies()).get(PREVIEW_COOKIE)?.value);

// With the switch off everything is open, and nothing has to be looked up.
const allOpen = async () => !PERSON_PLANS_ENFORCED && (await preview()) === null;

// Their own families count, not the others a super admin can look at. Memoized
// per request, as getViewer is.
export const getPersonAccess = cache(async (viewer: Viewer): Promise<PersonAccess> => {
  const [plans, bought, pretend] = await Promise.all([plansOf(viewer.familyIds), boughtPersonPlans([viewer.userId]), preview()]);
  return effectivePersonAccess(plans, { bought: bought.get(viewer.userId), preview: pretend });
});

export async function mayUse(viewer: Viewer, feature: FeatureId): Promise<boolean> {
  return (await allOpen()) || mayUseFeature(await getPersonAccess(viewer), feature);
}

// For an action or a route: the refusal that opens the upgrade popup, or null.
export async function refuseFeature(viewer: Viewer, feature: FeatureId): Promise<Refusal | null> {
  return (await mayUse(viewer, feature)) ? null : fail(featureRefusal(feature), { feature });
}

// What is locked for this viewer, with what the popup says. Empty when all is open.
export async function getLockedOffers(viewer: Viewer): Promise<LockedOffers> {
  if (await allOpen()) return {};
  const [access, asked] = await Promise.all([getPersonAccess(viewer), headers()]);
  return lockedOffers(access, isAppUserAgent(asked.get("user-agent") ?? ""));
}

// For a job that runs for many people at once, with no request of theirs.
export async function usersWhoMayUse(userIds: readonly string[], feature: FeatureId): Promise<string[]> {
  if (!PERSON_PLANS_ENFORCED || userIds.length === 0) return [...userIds];
  const [rows, bought] = await Promise.all([
    getDb()
      .select({ userId: user.id, plan: families.plan })
      .from(user)
      .innerJoin(members, sql`${members.email} = lower(${user.email})`)
      .innerJoin(familyPeople, eq(familyPeople.personId, members.personId))
      .innerJoin(families, eq(families.id, familyPeople.familyId))
      .where(inArray(user.id, [...userIds])),
    boughtPersonPlans(userIds),
  ]);
  return userIds.filter((id) => {
    const plans = rows.filter((r) => r.userId === id).map((r) => r.plan);
    return mayUseFeature(effectivePersonAccess(plans, { bought: bought.get(id) }), feature);
  });
}
