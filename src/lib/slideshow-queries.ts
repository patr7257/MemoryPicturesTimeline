// Server-only reads for the slideshow. Every read goes through the access
// helpers, so a viewer only ever gets photos of vacations they may see.
import "server-only";

import { inArray } from "drizzle-orm";

import { getDb } from "@/db";
import { photos, trips } from "@/db/schema";
import { findVisibleTrip } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import type { TripFilter } from "@/lib/active-family";
import { filteredTripIds } from "@/lib/active-family-queries";
import { getCommentsForTrips } from "@/lib/comment-queries";
import { inVacation } from "@/lib/photo-move";
import {
  sortByTime,
  type SlideshowComment,
  type SlideshowPhoto,
  type SlideshowVacation,
  type VacationPhoto,
} from "@/lib/slideshow";

export type SlideshowScope = { tripId: string } | TripFilter;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type TripInfo = { id: string; title: string; startDate: string };

async function loadPhotos(viewer: Viewer, tripRows: TripInfo[]): Promise<SlideshowPhoto[]> {
  if (tripRows.length === 0) return [];
  const ids = tripRows.map((t) => t.id);
  const byTrip = new Map(tripRows.map((t) => [t.id, t]));

  const [photoRows, commentRows] = await Promise.all([
    getDb()
      .select({
        id: photos.id,
        tripId: photos.tripId,
        width: photos.width,
        height: photos.height,
        takenAt: photos.takenAt,
        city: photos.city,
        country: photos.country,
        caption: photos.caption,
      })
      .from(photos)
      .where(inArray(photos.tripId, ids))
      .then(inVacation),
    getCommentsForTrips(viewer, ids),
  ]);

  // Comments arrive oldest first; keep that order per photo.
  const commentsByPhoto = new Map<string, SlideshowComment[]>();
  for (const c of commentRows) {
    if (!c.photoId) continue;
    const list = commentsByPhoto.get(c.photoId) ?? [];
    list.push({ authorName: c.authorName, body: c.body });
    commentsByPhoto.set(c.photoId, list);
  }

  return sortByTime(
    photoRows.map((p) => {
      const trip = byTrip.get(p.tripId)!;
      return {
        id: p.id,
        width: p.width,
        height: p.height,
        takenAt: p.takenAt ? p.takenAt.toISOString() : null,
        city: p.city,
        country: p.country,
        caption: p.caption,
        tripId: p.tripId,
        tripTitle: trip.title,
        tripStartDate: trip.startDate,
        comments: commentsByPhoto.get(p.id) ?? [],
      };
    }),
  );
}

// { tripId }: that vacation's photos, or null when it is missing or the
// viewer may not see it (callers answer notFound()).
// { personIds }: photos of every vacation the viewer may see on which ANY of the
// people is tagged. Missing or empty personIds: every vacation the viewer may
// see. A non-empty list with no well-formed id matches nothing (never everything).
// Time order: vacations by start date, then photos by takenAt, undated last.
export async function getSlideshowPhotos(
  viewer: Viewer,
  scope: SlideshowScope,
): Promise<SlideshowPhoto[] | null> {
  if ("tripId" in scope) {
    if (!UUID.test(scope.tripId)) return null;
    const trip = await findVisibleTrip(viewer, scope.tripId);
    if (!trip) return null;
    return loadPhotos(viewer, [{ id: trip.id, title: trip.title, startDate: trip.startDate }]);
  }

  const ids = await filteredTripIds(viewer, scope);
  if (ids.size === 0) return [];
  const tripRows = await getDb()
    .select({ id: trips.id, title: trips.title, startDate: trips.startDate })
    .from(trips)
    .where(inArray(trips.id, [...ids]));
  return loadPhotos(viewer, tripRows);
}

// Every vacation the viewer may see (narrowed exactly like
// getSlideshowPhotos), with its photos in time order. Vacations without photos
// are included; the screen builder drops them.
export async function getSlideshowVacations(
  viewer: Viewer,
  filter: TripFilter,
): Promise<SlideshowVacation[]> {
  const ids = await filteredTripIds(viewer, filter);
  if (ids.size === 0) return [];
  const db = getDb();
  const tripRows = await db
    .select({
      id: trips.id,
      title: trips.title,
      startDate: trips.startDate,
      endDate: trips.endDate,
      locationName: trips.locationName,
      description: trips.description,
      coverPhotoId: trips.coverPhotoId,
    })
    .from(trips)
    .where(inArray(trips.id, [...ids]));
  if (tripRows.length === 0) return [];

  const photoRows = await db
    .select({ id: photos.id, tripId: photos.tripId, takenAt: photos.takenAt, caption: photos.caption })
    .from(photos)
    .where(
      inArray(
        photos.tripId,
        tripRows.map((t) => t.id),
      ),
    )
    .then(inVacation);

  // Same photo order as the photo slideshow: by takenAt, undated last.
  const sorted = sortByTime(
    photoRows.map((p) => ({
      id: p.id,
      caption: p.caption,
      tripId: p.tripId,
      tripStartDate: "",
      takenAt: p.takenAt ? p.takenAt.toISOString() : null,
    })),
  );
  const byTrip = new Map<string, VacationPhoto[]>();
  for (const p of sorted) {
    const list = byTrip.get(p.tripId) ?? [];
    list.push({ id: p.id, caption: p.caption });
    byTrip.set(p.tripId, list);
  }

  return tripRows
    .map((t) => ({
      id: t.id,
      title: t.title,
      startDate: t.startDate,
      endDate: t.endDate,
      locationName: t.locationName,
      note: t.description,
      coverPhotoId: t.coverPhotoId,
      photos: byTrip.get(t.id) ?? [],
    }))
    .sort((a, b) =>
      a.startDate !== b.startDate ? (a.startDate < b.startDate ? -1 : 1) : a.id < b.id ? -1 : 1,
    );
}
