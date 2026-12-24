// Server-only reads for the TV. Everything goes through the access helpers and
// the reads the app's own pages use, so a pass never shows more than its person
// could open themselves. Null means "not found or not visible".
import "server-only";

import { findVisiblePhoto, findVisibleTrip, viewerForUserId } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import { mayUse } from "@/lib/feature-access";
import { getTripWithPhotos } from "@/lib/queries";
import { getSlideshowPhotos, getSlideshowVacations } from "@/lib/slideshow-queries";

import type { CastPhotoResponse, CastSlideshowResponse, CastTrip, CastTripResponse } from "./protocol";
import { castPhoto, castShow, castTrip, viewerFromPass, withoutInfo, type SlideshowQuery } from "./request";

// Empty when not configured: signing then throws and every pass is refused.
export const castSecret = (): string => process.env.BETTER_AUTH_SECRET ?? "";

export function castViewer(req: Request): Promise<{ viewer: Viewer; expiresAt: string } | null> {
  return viewerFromPass(req.headers.get("authorization"), {
    secret: castSecret(),
    now: new Date(),
    loadViewer: viewerForUserId,
  });
}

// In the order asked for; ids the viewer may not see are left out.
export async function getCastTrips(viewer: Viewer, ids: string[]): Promise<CastTrip[]> {
  const found = await Promise.all(ids.map((id) => getTripWithPhotos(viewer, id)));
  return found.flatMap((d) => (d ? [castTrip(d.trip, d.photos, d.people)] : []));
}

export async function getCastTrip(viewer: Viewer, id: string): Promise<CastTripResponse | null> {
  const data = await getTripWithPhotos(viewer, id);
  if (!data) return null;
  return {
    trip: castTrip(data.trip, data.photos, data.people),
    photos: data.photos.map((p) => ({ id: p.id, width: p.width, height: p.height })),
  };
}

// An unsorted photo is not found, for its uploader and super admins too.
export async function findCastPhoto(viewer: Viewer, id: string) {
  const found = await findVisiblePhoto(viewer, id);
  return found?.trip ? { photo: found.photo, trip: found.trip } : null;
}

export async function getCastPhoto(viewer: Viewer, id: string): Promise<CastPhotoResponse | null> {
  const found = await findCastPhoto(viewer, id);
  if (!found) return null;
  // The slideshow's read of the same vacation, so the photo has the same shape
  // and comments there and here.
  const photos = await getSlideshowPhotos(viewer, { tripId: found.trip.id });
  const photo = photos?.find((p) => p.id === found.photo.id);
  if (!photo) return null;
  const shown = castPhoto(photo);
  return { photo: (await mayUse(viewer, "slideshow_own_way")) ? shown : withoutInfo(shown) };
}

export async function getCastSlides(viewer: Viewer, query: SlideshowQuery): Promise<CastSlideshowResponse | null> {
  const ownWay = await mayUse(viewer, "slideshow_own_way");
  const { kind, scope } = query;
  const filter = "personIds" in scope ? { familyId: scope.familyId ?? null, personIds: scope.personIds, match: scope.match ?? ("any" as const) } : null;
  if (kind === "photo") {
    const photos = await getSlideshowPhotos(viewer, filter ?? scope as { tripId: string });
    return photos ? castShow({ kind, photos }, query, ownWay) : null;
  }
  if ("personIds" in scope) {
    return castShow({ kind, vacations: filter ? await getSlideshowVacations(viewer, filter) : [] }, query, ownWay);
  }
  const trip = await findVisibleTrip(viewer, scope.tripId);
  if (!trip) return null;
  const vacations = (await getSlideshowVacations(viewer, { familyId: null, personIds: [], match: "any" })).filter((v) => v.id === trip.id);
  return castShow({ kind, vacations }, query, ownWay);
}
