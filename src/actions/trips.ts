"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { families, familyPeople, photos, tripPeople, trips, tripShares } from "@/db/schema";
import { findVisibleTrip, getViewer, tripAudienceUserIds } from "@/lib/access";
import { validateLatLng } from "@/lib/photo-location";
import { AccessError, canManageTrip, type Viewer } from "@/lib/access-policy";
import { fail, type ActionResult } from "@/lib/action-result";
import { syncVisitedForTrip } from "@/lib/auto-visited-sync";
import { isUuid } from "@/lib/family-admin";
import { getPersonFacts } from "@/lib/family-queries";
import { CANNOT_MOVE_HOME, canMoveHomeFamily, decideHomeFamily } from "@/lib/home-family";
import { announceCreated, announceShared, announceTagged } from "@/lib/notifications/announce";
import { tripCreatedPayload } from "@/lib/push/copy";
import { broadcastPush } from "@/lib/push/send";
import { deleteObjects, r2Configured } from "@/lib/r2";
import { photosFit, PHOTOS_FULL, vacationFits, VACATIONS_FULL } from "@/lib/quota";
import { photosIn, vacationsIn } from "@/lib/usage-queries";
import { keysSafeToDelete } from "@/lib/trip-delete";
import { getTripSharing, shareFamily } from "@/lib/share-queries";
import { TRIP_NOT_FOUND, cleanIdList, decideNewShares, decideShares, decideTags, type TripSharing } from "@/lib/share-rules";

// deleteObjects takes at most 1000 keys per call.
const R2_DELETE_BATCH = 1000;

const GENERIC = "Something went wrong. Try again.";

// Marks the countries of a vacation as visited for its tagged people, after
// the response. syncVisitedForTrip never throws, so it cannot fail the action.
const scheduleVisitedSync = (tripId: string) => after(() => syncVisitedForTrip(tripId));

async function tagsOf(tripId: string): Promise<string[]> {
  const rows = await getDb()
    .select({ personId: tripPeople.personId })
    .from(tripPeople)
    .where(eq(tripPeople.tripId, tripId));
  return rows.map((r) => r.personId);
}

// The trip when the viewer may manage it (creator or super admin). A trip the
// viewer cannot even see reads as missing.
async function requireManagedTrip(viewer: Viewer, tripId: string) {
  const trip = await findVisibleTrip(viewer, tripId);
  if (!trip) throw new AccessError("Trip not found");
  if (!canManageTrip(viewer, trip)) {
    throw new AccessError("Only the creator or a super admin can change this trip");
  }
  return trip;
}

// The home family for a create or an edit: the family must exist and the
// viewer must be allowed to pick it (decideHomeFamily).
async function homeFamilyFor(viewer: Viewer, familyId: unknown) {
  const exists =
    isUuid(familyId) &&
    !!(await getDb().query.families.findFirst({ where: eq(families.id, familyId) }));
  return decideHomeFamily(viewer, familyId, exists);
}

export type CreateTripInput = {
  title: string;
  // The family whose storage holds the photos. It never decides who sees the vacation.
  familyId: string;
  startDate: string; // yyyy-mm-dd
  endDate?: string | null;
  locationName?: string | null;
  description?: string | null;
  // People tagged at creation: it counts as their own vacation.
  personIds?: string[];
  // Who else sees it, from the home family. Left out: everyone in it.
  shareWith?: string[] | null;
};

export async function createTrip(input: CreateTripInput): Promise<ActionResult<{ id: string }>> {
  const viewer = await getViewer();
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  if (!title) return fail("Title is required");
  if (typeof input.startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) {
    return fail("Start date is required");
  }

  let id: string | null;
  let personIds: string[];
  let shareIds: string[];
  try {
    const home = await homeFamilyFor(viewer, input.familyId);
    if (!home.ok) return fail(home.error);

    // Every tag is new here: each must be someone the viewer may tag. A
    // refusal writes nothing.
    const requested = input.personIds ?? [];
    const inFamily = await getDb()
      .select({ personId: familyPeople.personId })
      .from(familyPeople)
      .where(eq(familyPeople.familyId, home.familyId));
    const family = inFamily.map((r) => r.personId);
    const facts = await getPersonFacts([...(cleanIdList(requested) ?? []), ...family]);
    const tags = decideTags(viewer, { current: [], next: requested, facts });
    if (!tags.ok) return fail(tags.error);
    personIds = tags.next;
    const shares = decideNewShares(viewer, { picked: input.shareWith, family, facts });
    if (!shares.ok) return fail(shares.error);
    shareIds = shares.personIds;

    id = await getDb().transaction(async (tx) => {
      // Locked, so two vacations made at once cannot both take the last place.
      const [family] = await tx
        .select({ plan: families.plan })
        .from(families)
        .where(eq(families.id, home.familyId))
        .for("update");
      if (!vacationFits(family?.plan ?? "free", await vacationsIn(home.familyId, tx))) return null;
      const [row] = await tx
        .insert(trips)
        .values({
          title,
          startDate: input.startDate,
          endDate: input.endDate || null,
          locationName: input.locationName?.trim() || null,
          description: input.description?.trim() || null,
          createdBy: viewer.userId,
          familyId: home.familyId,
        })
        .returning({ id: trips.id });
      if (personIds.length > 0) {
        await tx
          .insert(tripPeople)
          .values(personIds.map((personId) => ({ tripId: row.id, personId })))
          .onConflictDoNothing();
      }
      if (shareIds.length > 0) {
        await tx
          .insert(tripShares)
          .values(shareIds.map((personId) => ({ tripId: row.id, personId, sharedBy: viewer.userId })))
          .onConflictDoNothing();
      }
      return row.id;
    });
  } catch (err) {
    console.error("[trips] create failed", err instanceof Error ? err.name : "error");
    return fail(GENERIC);
  }

  if (id === null) return fail(VACATIONS_FULL, { limit: { kind: "vacations", familyId: input.familyId } });
  const tripId = id;
  if (personIds.length > 0) scheduleVisitedSync(tripId);

  announceCreated(viewer.userId, tripId);
  // Push after the response; a failing push must never fail the create.
  after(async () => {
    try {
      await broadcastPush(
        "trip_created",
        tripCreatedPayload({ tripId, tripTitle: title }),
        { excludeUserId: viewer.userId, onlyUserIds: await tripAudienceUserIds(tripId) },
      );
    } catch (err) {
      console.error("[push] trip_created failed", err instanceof Error ? err.message : err);
    }
  });

  revalidatePath("/", "layout");
  return { ok: true, id: tripId };
}

export type UpdateTripInput = {
  id: string;
  title?: string;
  startDate?: string;
  endDate?: string | null;
  locationName?: string | null;
  description?: string | null;
  lat?: number | null;
  lng?: number | null;
  coverPhotoId?: string | null;
  familyId?: string;
};

// Throws on a bad input; a family without room for the vacation is a refusal.
export async function updateTrip(input: UpdateTripInput): Promise<ActionResult> {
  const viewer = await getViewer();
  const current = await requireManagedTrip(viewer, input.id);
  const db = getDb();
  const patch: Partial<typeof trips.$inferInsert> = {};
  // Only a change is checked: saving with the same home family is a no-op.
  if (input.familyId !== undefined && input.familyId !== current.familyId) {
    if (!canMoveHomeFamily(viewer, current.familyId ?? null)) {
      throw new AccessError(CANNOT_MOVE_HOME);
    }
    const home = await homeFamilyFor(viewer, input.familyId);
    if (!home.ok) throw new AccessError(home.error);
    patch.familyId = home.familyId;
  }
  if (input.title !== undefined) {
    const t = input.title.trim();
    if (!t) throw new Error("Title cannot be empty");
    patch.title = t;
  }
  if (input.startDate !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.startDate)) throw new Error("Bad start date");
    patch.startDate = input.startDate;
  }
  if (input.endDate !== undefined) patch.endDate = input.endDate || null;
  if (input.locationName !== undefined) patch.locationName = input.locationName?.trim() || null;
  if (input.description !== undefined) patch.description = input.description?.trim() || null;
  if (input.lat !== undefined || input.lng !== undefined) {
    // Both together: a real spot, or both null to clear the place.
    if (input.lat === null && input.lng === null) {
      patch.lat = null;
      patch.lng = null;
    } else {
      const spot = validateLatLng(input.lat, input.lng);
      if (!spot.ok) throw new Error("Bad location");
      patch.lat = spot.value.lat;
      patch.lng = spot.value.lng;
    }
  }
  if (input.coverPhotoId !== undefined) patch.coverPhotoId = input.coverPhotoId;
  if (Object.keys(patch).length === 0) return { ok: true };

  const to = patch.familyId;
  if (to) {
    const full = await db.transaction(async (tx) => {
      // Locked, as for a new vacation (createTrip).
      const [family] = await tx.select({ plan: families.plan }).from(families).where(eq(families.id, to)).for("update");
      const plan = family?.plan ?? "free";
      if (!vacationFits(plan, await vacationsIn(to, tx))) return "vacations" as const;
      if (!photosFit(plan, await photosIn(current.id, tx), 0)) return "photos" as const;
      await tx.update(trips).set(patch).where(eq(trips.id, input.id));
      return null;
    });
    if (full) return fail(full === "vacations" ? VACATIONS_FULL : PHOTOS_FULL, { limit: { kind: full, familyId: to } });
  } else {
    await db.update(trips).set(patch).where(eq(trips.id, input.id));
  }
  // The vacation's own place counts for auto-visited.
  if (patch.lat !== undefined || patch.lng !== undefined) scheduleVisitedSync(input.id);
  revalidatePath("/", "layout");
  return { ok: true };
}

// Replaces the tags. Tags belong to the creator and super admins: they may
// remove any tag, keep the ones already there, and add only people they may tag.
export async function setTripPeople(tripId: string, personIds: string[]): Promise<ActionResult> {
  const viewer = await getViewer();
  try {
    const trip = await findVisibleTrip(viewer, tripId);
    if (!trip) return fail(TRIP_NOT_FOUND);
    if (!canManageTrip(viewer, trip)) {
      return fail("Only the creator or a super admin can change who was on this vacation.");
    }
    const current = await tagsOf(tripId);
    const facts = await getPersonFacts(cleanIdList(personIds) ?? []);
    const tags = decideTags(viewer, { current, next: personIds, facts });
    if (!tags.ok) return fail(tags.error);
    const next = tags.next;
    await getDb().transaction(async (tx) => {
      await tx.delete(tripPeople).where(eq(tripPeople.tripId, tripId));
      if (next.length > 0) {
        await tx
          .insert(tripPeople)
          .values(next.map((personId) => ({ tripId, personId })))
          .onConflictDoNothing();
      }
    });
    announceTagged(viewer.userId, tripId, next.filter((id) => !current.includes(id)));
  } catch (err) {
    console.error("[trips] set people failed", err instanceof Error ? err.name : "error");
    return fail(GENERIC);
  }
  scheduleVisitedSync(tripId);
  revalidatePath("/", "layout");
  return { ok: true };
}

// Who sees a vacation, for the upload page. Null when the viewer cannot see it.
export async function loadTripSharing(tripId: string): Promise<TripSharing | null> {
  const viewer = await getViewer();
  const trip = await findVisibleTrip(viewer, tripId);
  return trip ? getTripSharing(viewer, trip) : null;
}

// Replaces the vacation's shares with the ticked people. New ones must be in the
// vacation's family; shares with people the saver may not see are left alone and
// never mentioned.
export async function setTripShares(tripId: string, personIds: string[]): Promise<ActionResult> {
  const viewer = await getViewer();
  try {
    // 1. Visible, else the generic refusal, before anything else is read.
    const trip = await findVisibleTrip(viewer, tripId);
    if (!trip) return fail(TRIP_NOT_FOUND);
    const db = getDb();
    const [family, tagged, shareRows] = await Promise.all([
      shareFamily(viewer, trip),
      tagsOf(tripId),
      db.select({ personId: tripShares.personId }).from(tripShares).where(eq(tripShares.tripId, tripId)),
    ]);
    const current = shareRows.map((r) => r.personId);
    const facts = await getPersonFacts([...(cleanIdList(personIds) ?? []), ...current]);
    // 2. canShareTrip, then 3. planShareChange, in that order (share-rules.ts).
    const plan = decideShares(viewer, {
      trip: { createdBy: trip.createdBy, personIds: tagged },
      current,
      ticked: personIds,
      facts,
      family: family?.memberIds ?? [],
    });
    if (!plan.ok) return fail(plan.error);
    // 4. Both changes in one transaction.
    if (plan.add.length > 0 || plan.remove.length > 0) {
      await db.transaction(async (tx) => {
        if (plan.add.length > 0) {
          await tx
            .insert(tripShares)
            .values(plan.add.map((personId) => ({ tripId, personId, sharedBy: viewer.userId })))
            .onConflictDoNothing();
        }
        if (plan.remove.length > 0) {
          await tx
            .delete(tripShares)
            .where(and(eq(tripShares.tripId, tripId), inArray(tripShares.personId, plan.remove)));
        }
      });
      announceShared(viewer.userId, tripId, plan.add);
    }
  } catch (err) {
    console.error("[trips] set shares failed", err instanceof Error ? err.name : "error");
    return fail(GENERIC);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteTrip(tripId: string): Promise<void> {
  await requireManagedTrip(await getViewer(), tripId);
  const db = getDb();
  // The keys must be read before the delete: the photo rows cascade with the vacation.
  const rows = await db
    .select({ id: photos.id, original: photos.r2KeyOriginal, k400: photos.r2Key400, k1200: photos.r2Key1200 })
    .from(photos)
    .where(eq(photos.tripId, tripId));
  const collected = rows.map((r) => ({ photoId: r.id, keys: [r.original, r.k400, r.k1200] }));
  await db.delete(trips).where(eq(trips.id, tripId));

  // A photo moved to another vacation since the read survived the cascade: keep its files.
  const survivors =
    collected.length > 0
      ? await db
          .select({ id: photos.id })
          .from(photos)
          .where(inArray(photos.id, collected.map((c) => c.photoId)))
      : [];
  const keys = keysSafeToDelete(collected, new Set(survivors.map((s) => s.id)));

  // Storage is best effort: an orphaned object is cheap, a failed action that
  // already removed the rows is not. Log the vacation id only.
  if (r2Configured()) {
    for (let i = 0; i < keys.length; i += R2_DELETE_BATCH) {
      try {
        await deleteObjects(keys.slice(i, i + R2_DELETE_BATCH));
      } catch (err) {
        console.error("[trips] storage delete failed for trip", tripId, err instanceof Error ? err.name : "error");
      }
    }
  } else if (keys.length > 0) {
    console.error("[trips] storage not configured, objects left for trip", tripId);
  }
  revalidatePath("/", "layout");
}
