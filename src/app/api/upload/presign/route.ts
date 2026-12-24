import { findVisibleTrip, getViewerOrNull } from "@/lib/access";
import type { FamilyLimit } from "@/lib/action-result";
import { ACCEPTED_MIMES, MAX_UPLOAD_BYTES, originalKey } from "@/lib/keys";
import { presignPut, r2Configured } from "@/lib/r2";
import { photosFit, PHOTOS_FULL, STORAGE_FULL, UNSORTED_FULL, unsortedFits, uploadAllowed } from "@/lib/quota";
import { countOwnUnsorted } from "@/lib/unsorted-queries";
import { parseUploadTarget } from "@/lib/upload-target";
import { photosIn, plansOf, quotaFactsForFamily } from "@/lib/usage-queries";

// Every refusal is logged: a rejected upload must leave a trace on the server.
function reject(status: number, error: string, context: Record<string, unknown>, limit?: FamilyLimit): Response {
  console.warn("[upload] presign rejected", JSON.stringify({ status, error, ...context }));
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
    filename?: string;
    contentType?: string;
    size?: number;
    tripId?: string;
    sortLater?: boolean;
  } | null;
  if (!body?.contentType || typeof body.size !== "number" || !Number.isInteger(body.size) || body.size <= 0) {
    return reject(400, "Bad request", { user, contentType: body?.contentType ?? null, size: body?.size ?? null });
  }
  const target = parseUploadTarget(body);
  if (!target) {
    // An old tab left open during a deploy does not send the target yet.
    return reject(400, "This page is out of date. Reload it and try again.", {
      user,
      contentType: body.contentType,
      size: body.size,
    });
  }
  const context = { user, contentType: body.contentType, size: body.size };
  if (body.contentType === "image/heic" || body.contentType === "image/heif") {
    return reject(
      415,
      "HEIC is not supported yet. Please upload JPEG (on iPhone: Settings, Camera, Formats, Most Compatible).",
      context,
    );
  }
  if (!ACCEPTED_MIMES.includes(body.contentType)) {
    return reject(415, "Only photos can be uploaded", context);
  }
  if (body.size > MAX_UPLOAD_BYTES) {
    return reject(413, "Photo is larger than 30 MB", context);
  }

  // A vacation is metered by its home family's plan. Sort later is only capped
  // for someone whose families are all on the free plan.
  if (target.kind === "trip") {
    const trip = await findVisibleTrip(viewer, target.tripId);
    if (!trip) return reject(404, "Trip not found", { ...context, trip: target.tripId });
    const facts = await quotaFactsForFamily(trip.familyId);
    if (!uploadAllowed(facts, body.size)) {
      return reject(413, STORAGE_FULL, { ...context, trip: trip.id }, full("storage", trip.familyId));
    }
    if (facts && !photosFit(facts.planId, await photosIn(trip.id))) {
      return reject(413, PHOTOS_FULL, { ...context, trip: trip.id }, full("photos", trip.familyId));
    }
  } else if (!unsortedFits(await plansOf(viewer.familyIds), await countOwnUnsorted(viewer.userId))) {
    return reject(413, UNSORTED_FULL, context);
  }

  const photoId = crypto.randomUUID();
  const key = originalKey(photoId, body.contentType);
  const url = await presignPut(key, body.contentType, body.size);
  return Response.json({ photoId, key, url });
}
