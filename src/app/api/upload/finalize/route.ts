import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { and, eq, isNull } from "drizzle-orm";

import { getDb } from "@/db";
import { photos, trips } from "@/db/schema";
import { findVisibleTrip, getViewerOrNull } from "@/lib/access";
import type { FamilyLimit } from "@/lib/action-result";
import { processOriginal } from "@/lib/images";
import { keyBelongsToPhoto, storedBytes, thumbKey } from "@/lib/keys";
import { validateLatLng } from "@/lib/photo-location";
import { getObjectBuffer, putObject, r2Configured } from "@/lib/r2";
import { finalizeLimitStep, photosFit, PHOTOS_FULL, STORAGE_FULL, uploadAllowed } from "@/lib/quota";
import { photosIn, planOfFamily, quotaFactsForFamily } from "@/lib/usage-queries";
import { syncVisitedForTrip } from "@/lib/auto-visited-sync";
import { fillTripLocations } from "@/lib/fill-locations";
import { reverseGeocode } from "@/lib/geocode";
import { parseUploadTarget, storedMeta } from "@/lib/upload-target";

// One photo per call; sharp on a large photo can take a while on a small box.
export const maxDuration = 60;

// Every refusal is logged: a rejected upload must leave a trace on the server.
function reject(status: number, error: string, context: Record<string, unknown>, limit?: FamilyLimit): Response {
  console.warn("[upload] finalize rejected", JSON.stringify({ status, error, ...context }));
  return Response.json({ error, limit }, { status });
}

// Opens the upgrade popup on the page.
const full = (kind: FamilyLimit["kind"], familyId: string | null): FamilyLimit | undefined => (familyId ? { kind, familyId } : undefined);

export async function POST(req: Request): Promise<Response> {
  const viewer = await getViewerOrNull();
  if (!viewer) return reject(401, "Unauthorized", {});
  const user = viewer.userId;
  if (!r2Configured()) {
    return reject(503, "Storage not configured", { user });
  }

  const body = (await req.json().catch(() => null)) as {
    photoId?: string;
    key?: string;
    tripId?: string;
    // "Sort later": no vacation yet, the photo waits in Unsorted.
    sortLater?: boolean;
    takenAt?: string | null;
    fileTime?: string | null;
    lat?: number | null;
    lng?: number | null;
  } | null;
  const target = body ? parseUploadTarget(body) : null;
  if (!body?.photoId || !body.key || !target) {
    return reject(400, "Bad request", { user });
  }
  const context = { user, trip: target.kind === "trip" ? target.tripId : "unsorted", photo: body.photoId };
  // The key must be the original of this very photo id: the thumbnails are
  // written under the photo id, so a mismatch could overwrite another photo.
  if (!keyBelongsToPhoto(body.key, body.photoId)) {
    return reject(400, "Bad key", context);
  }

  const { photoId, key } = body;
  const db = getDb();

  // Uploading needs sight of the trip. Checked before the idempotent lookup so
  // a guessed key never returns a photo row from a trip the viewer cannot see.
  const trip = target.kind === "trip" ? await findVisibleTrip(viewer, target.tripId) : null;
  if (target.kind === "trip" && !trip) return reject(404, "Trip not found", context);
  const tripId = trip?.id ?? null;

  // Idempotent: a retry after a half-completed finalize returns the row that
  // already exists (r2_key_original is UNIQUE).
  const findExisting = () => db.query.photos.findFirst({ where: eq(photos.r2KeyOriginal, body.key!) });
  const existing = await findExisting();
  if (existing) {
    if (existing.tripId !== tripId || existing.uploaderId !== viewer.userId) {
      return reject(400, "Bad key", context);
    }
    return Response.json({ photo: existing, existed: true });
  }

  let original: Buffer;
  try {
    original = await getObjectBuffer(body.key);
  } catch {
    // The PUT to R2 never landed; the client must re-upload from presign.
    return reject(410, "Original not found in storage, upload again", context);
  }

  // Checked again here: presign cannot know what other uploads are in flight.
  if (trip && !uploadAllowed(await quotaFactsForFamily(trip.familyId), original.length)) {
    // A retry can pass the check above while the first request is still
    // storing this photo. Look again before refusing.
    const stored = await findExisting();
    const step = finalizeLimitStep({ allowed: false, rowExists: Boolean(stored) });
    if (step === "return-existing" && stored) {
      if (stored.tripId !== tripId || stored.uploaderId !== viewer.userId) {
        return reject(400, "Bad key", context);
      }
      return Response.json({ photo: stored, existed: true });
    }
    // The refused original is left in storage on purpose: a request still
    // processing this photo may be about to store its row, and a deleted
    // original cannot be brought back. pnpm storage:audit lists leftovers.
    return reject(413, STORAGE_FULL, context, full("storage", trip.familyId));
  }

  let processed: Awaited<ReturnType<typeof processOriginal>>;
  try {
    processed = await processOriginal(original);
    await Promise.all([
      putObject(thumbKey(body.photoId, 400), processed.thumb400, "image/webp"),
      putObject(thumbKey(body.photoId, 1200), processed.thumb1200, "image/webp"),
    ]);
  } catch (err) {
    console.error("[upload] finalize processing failed", JSON.stringify(context), err);
    return Response.json({ error: "Processing the photo failed. Press retry." }, { status: 500 });
  }

  // A location off the map is dropped, not stored. Sort later drops it always.
  const meta = storedMeta(target, body);
  const spot = validateLatLng(meta.lat, meta.lng);
  const lat = spot.ok ? spot.value.lat : null;
  const lng = spot.ok ? spot.value.lng : null;
  const geo = lat !== null && lng !== null
    ? await reverseGeocode(lat, lng)
    : { city: null, country: null };

  const plan = await planOfFamily(trip?.familyId ?? null);
  const saved = await db.transaction(async (tx) => {
    // Where photos are counted, the vacation is locked: a batch uploads in
    // parallel, and every request would otherwise see the same free place.
    if (trip && !photosFit(plan, Number.MAX_SAFE_INTEGER)) {
      await tx.select({ id: trips.id }).from(trips).where(eq(trips.id, trip.id)).for("update");
      const [stored] = await tx.select({ id: photos.id }).from(photos).where(eq(photos.r2KeyOriginal, key));
      if (!stored && !photosFit(plan, await photosIn(trip.id, tx))) return "full" as const;
    }
    return tx
    .insert(photos)
    .values({
      id: photoId,
      tripId,
      r2KeyOriginal: key,
      r2Key400: thumbKey(photoId, 400),
      r2Key1200: thumbKey(photoId, 1200),
      width: processed.width,
      height: processed.height,
      blurhash: processed.blurhash,
      bytes: storedBytes(original, processed.thumb400, processed.thumb1200),
      takenAt: meta.takenAt,
      scannedAt: meta.scannedAt,
      lat,
      lng,
      city: geo.city,
      country: geo.country,
      uploaderId: viewer.userId,
    })
    .onConflictDoNothing({ target: photos.r2KeyOriginal })
    .returning();
  });
  if (saved === "full") return reject(413, PHOTOS_FULL, context, full("photos", trip?.familyId ?? null));
  const [row] = saved;

  // Unsorted: nothing to pin, fill or mark until it is moved into a vacation.
  if (!trip) {
    revalidatePath("/", "layout");
    return Response.json({ photo: row ?? null, existed: false });
  }

  // Give the trip a map pin from its first GPS-tagged photo.
  if (lat !== null && lng !== null) {
    await db
      .update(trips)
      .set({ lat, lng })
      .where(and(eq(trips.id, trip.id), isNull(trips.lat)));
  }

  // Photos without GPS borrow the spot of a photo from the same day. Best
  // effort: a failure here never fails the upload.
  try {
    await fillTripLocations(trip.id);
  } catch (err) {
    console.error("[upload] location fill failed for trip", trip.id, err instanceof Error ? err.name : "error");
  }

  // Mark the countries this vacation shows. Runs after the response and never fails it.
  after(() => syncVisitedForTrip(trip.id));

  revalidatePath("/", "layout");
  return Response.json({ photo: row ?? null, existed: false });
}
