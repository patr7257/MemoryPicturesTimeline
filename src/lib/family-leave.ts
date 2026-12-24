// Server-only. What goes when someone leaves a family.
import "server-only";

import { and, eq, inArray } from "drizzle-orm";

import type { getDb } from "@/db";
import { trips, tripShares } from "@/db/schema";

type Writer = Pick<ReturnType<typeof getDb>, "select" | "delete">;

// Takes back what was shared with them on the vacations of that home family.
// Run it in the transaction that deletes the family_people rows, with the rows
// that were really deleted. Their tags, the vacations they added and shares on
// other families' vacations stay; coming back restores nothing.
export async function dropSharesOnLeaving(
  tx: Writer,
  left: readonly { familyId: string; personId: string }[],
): Promise<void> {
  for (const { familyId, personId } of left) {
    const home = tx.select({ id: trips.id }).from(trips).where(eq(trips.familyId, familyId));
    await tx.delete(tripShares).where(and(eq(tripShares.personId, personId), inArray(tripShares.tripId, home)));
  }
}
