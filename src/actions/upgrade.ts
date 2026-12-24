"use server";

import { headers } from "next/headers";

import { getViewerOrNull } from "@/lib/access";
import type { FamilyLimit } from "@/lib/action-result";
import { getFamilyScope } from "@/lib/active-family-queries";
import { isAppUserAgent } from "@/lib/app-shell";
import { getFamilySubscription } from "@/lib/subscription-queries";
import { familyOffer, type UpgradeOffer } from "@/lib/upgrade";

const KINDS: readonly FamilyLimit["kind"][] = ["plan", "people", "vacations", "photos", "storage"];

// What the popup says when a family's plan was full. The names and numbers of a
// family go only to someone who may look at it.
export async function loadFamilyOffer(limit: FamilyLimit): Promise<UpgradeOffer | null> {
  const viewer = await getViewerOrNull();
  if (!viewer || !KINDS.includes(limit?.kind)) return null;
  const [{ families }, asked] = await Promise.all([getFamilyScope(viewer), headers()]);
  const family = families.some((f) => f.id === limit.familyId) ? await getFamilySubscription(viewer, limit.familyId) : null;
  return familyOffer(limit.kind, family, isAppUserAgent(asked.get("user-agent") ?? ""));
}
