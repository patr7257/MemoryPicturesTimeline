"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { comments, photos, trips } from "@/db/schema";
import { findVisiblePhoto, findVisibleTrip, getViewer } from "@/lib/access";
import { AccessError, canManagePhoto } from "@/lib/access-policy";
import { fail, type ActionResult } from "@/lib/action-result";
import { syncVisitedForTrip } from "@/lib/auto-visited-sync";
import { fillTripLocations } from "@/lib/fill-locations";
import { reverseGeocode } from "@/lib/geocode";
import { validateLatLng } from "@/lib/photo-location";
import { planPhotoMove } from "@/lib/photo-move";
import { getVisibleTripOptions, type TripOption } from "@/lib/queries";
import { photosFit, PHOTOS_FULL } from "@/lib/quota";
import { deleteObjects, r2Configured } from "@/lib/r2";
import { parseTakenAt, validateCaption } from "@/lib/trip-view";
import { photosIn, planOfFamily } from "@/lib/usage-queries";

async function requireManagedPhoto(photoId: string) {
  const viewer = await getViewer();
  const found = await findVisiblePhoto(viewer, photoId);
  if (!found) throw new AccessError("Photo not found");
  if (!canManagePhoto(viewer, found.photo)) {
    throw new AccessError("Only the uploader or a super admin can change this photo");
  }
  return found;
}

export async function deletePhoto(photoId: string): Promise<void> {
  const { photo, trip } = await requireManagedPhoto(photoId);
  const db = getDb();

  // Row first (its comments cascade), clearing the cover if it was this photo.
  // An unsorted photo has no vacation and so no cover to clear.
  await db.delete(photos).where(eq(photos.id, photo.id));
  if (trip) {
    await db
      .update(trips)
      .set({ coverPhotoId: null })
      .where(and(eq(trips.id, trip.id), eq(trips.coverPhotoId, photo.id)));
  }

  // Storage is best effort: an orphaned object is cheap, a failed action that
  // already removed the row is not. Log the photo id only.
  if (r2Configured()) {
    try {
      await deleteObjects([photo.r2KeyOriginal, photo.r2Key400, photo.r2Key1200]);
    } catch (err) {
      console.error(
        "[photos] storage delete failed for photo",
        photo.id,
        err instanceof Error ? err.name : "error",
      );
    }
  } else {
    console.error("[photos] storage not configured, objects left for photo", photo.id);
  }

  revalidatePath("/", "layout");
}

// Returns the stored caption (trimmed, null when cleared).
export async function updatePhotoCaption(
  photoId: string,
  caption: string,
): Promise<string | null> {
  const { photo } = await requireManagedPhoto(photoId);
  const checked = validateCaption(caption);
  if (!checked.ok) throw new Error(checked.error);
  await getDb().update(photos).set({ caption: checked.value }).where(eq(photos.id, photo.id));
  revalidatePath("/", "layout");
  return checked.value;
}

// Sets where the photo was taken, picked on a map. City and country are looked
// up again for the new spot (best effort: null when the lookup fails).
export async function updatePhotoLocation(
  photoId: string,
  lat: number,
  lng: number,
): Promise<{ lat: number; lng: number; city: string | null; country: string | null; locationInferred: false }> {
  const { photo } = await requireManagedPhoto(photoId);
  const checked = validateLatLng(lat, lng);
  if (!checked.ok) throw new Error(checked.error);
  const geo = await reverseGeocode(checked.value.lat, checked.value.lng);
  // A spot set by hand is exact: it is no longer an inferred one.
  const stored = { ...checked.value, city: geo.city, country: geo.country, locationInferred: false as const };
  await getDb().update(photos).set(stored).where(eq(photos.id, photo.id));
  const tripId = photo.tripId;
  if (tripId) after(() => syncVisitedForTrip(tripId));
  revalidatePath("/", "layout");
  return stored;
}

// Sets when the photo was taken: date "yyyy-mm-dd" and optional time "hh:mm"
// as the wall clock (see parseTakenAt). An empty date clears it. Returns the
// stored value so the page can move the photo to its new day at once.
export async function updatePhotoTakenAt(
  photoId: string,
  date: string,
  time: string,
): Promise<Date | null> {
  const { photo } = await requireManagedPhoto(photoId);
  const checked = parseTakenAt(date, time);
  if (!checked.ok) throw new Error(checked.error);
  await getDb().update(photos).set({ takenAt: checked.value }).where(eq(photos.id, photo.id));
  revalidatePath("/", "layout");
  return checked.value;
}

// The vacations a photo can be moved to: every one the viewer can see.
export async function listMoveTargets(): Promise<TripOption[]> {
  const viewer = await getViewer();
  return getVisibleTripOptions(viewer);
}

// Moves photos into a vacation: out of another one or out of Unsorted. Their
// notes go with them, a cover that pointed at one is cleared, a location
// borrowed from the old vacation is dropped, and the new vacation fills
// locations and visited countries again. Rules: src/lib/photo-move.ts.
export async function movePhotos(
  photoIds: string[],
  tripId: string,
): Promise<ActionResult<{ moved: number }>> {
  try {
    const viewer = await getViewer();
    const ids = Array.from(new Set(Array.isArray(photoIds) ? photoIds : []));
    const [found, target] = await Promise.all([
      Promise.all(ids.map((id) => findVisiblePhoto(viewer, id).then((f) => f?.photo ?? null))),
      typeof tripId === "string" ? findVisibleTrip(viewer, tripId) : Promise.resolve(null),
    ]);
    const plan = planPhotoMove(viewer, found, target);
    if (!plan.ok) return fail(plan.error);
    if (plan.photoIds.length === 0 || !target) return { ok: true, moved: 0 };
    if (!photosFit(await planOfFamily(target.familyId), await photosIn(target.id), plan.photoIds.length)) {
      return fail(PHOTOS_FULL, target.familyId ? { limit: { kind: "photos", familyId: target.familyId } } : undefined);
    }

    await getDb().transaction(async (tx) => {
      await tx.update(photos).set({ tripId: target.id }).where(inArray(photos.id, plan.photoIds));
      if (plan.clearLocation.length > 0) {
        await tx
          .update(photos)
          .set({ lat: null, lng: null, city: null, country: null, locationInferred: false })
          .where(inArray(photos.id, plan.clearLocation));
      }
      await tx.update(comments).set({ tripId: target.id }).where(inArray(comments.photoId, plan.photoIds));
      if (plan.fromTripIds.length > 0) {
        await tx
          .update(trips)
          .set({ coverPhotoId: null })
          .where(and(inArray(trips.id, plan.fromTripIds), inArray(trips.coverPhotoId, plan.photoIds)));
      }
    });

    after(async () => {
      try {
        await fillTripLocations(target.id);
      } catch (err) {
        console.error("[photos] location fill failed for trip", target.id, err instanceof Error ? err.name : "error");
      }
      await syncVisitedForTrip(target.id);
    });
    revalidatePath("/", "layout");
    return { ok: true, moved: plan.photoIds.length };
  } catch (err) {
    console.error("[photos] move failed", err instanceof Error ? err.name : "error");
    return fail("Could not move the photos. Try again.");
  }
}
