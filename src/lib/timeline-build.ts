// Groups vacations, tags and photos into the years the timeline draws. Pure: the
// database query (src/lib/queries.ts) and the example (src/lib/demo/views.ts)
// share it, so both read the same way.
import { tripPin } from "./trip-pin";

export type PersonRef = { id: string; name: string };

export type PhotoPreview = {
  id: string;
  width: number;
  height: number;
  blurhash: string | null;
  takenAt: Date | null;
  city: string | null;
  caption: string | null;
};

export type TimelineTrip = {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  locationName: string | null;
  lat: number | null;
  lng: number | null;
  people: PersonRef[];
  photoCount: number;
  previewPhotos: PhotoPreview[];
  coverPhotoId: string | null;
  createdBy: string | null;
  // The viewer may edit details, change tags and delete this trip.
  canManage: boolean;
};

export type TimelineYear = { year: number; trips: TimelineTrip[] };

const PREVIEW_COUNT = 5;

export type BuildTrip = {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  locationName: string | null;
  lat: number | null;
  lng: number | null;
  coverPhotoId: string | null;
  createdBy: string | null;
};

export type BuildPhoto = PhotoPreview & { tripId: string; lat: number | null; lng: number | null };

// The years, newest first. `trips` holds only what may be shown, newest first;
// `people` in name order; `photos` oldest first. Tags and photos of other
// vacations are ignored.
export function buildTimeline<T extends BuildTrip>(input: {
  trips: readonly T[];
  tripPeople: readonly { tripId: string; personId: string }[];
  people: readonly PersonRef[];
  photos: readonly BuildPhoto[];
  canManage: (trip: T) => boolean;
}): TimelineYear[] {
  const peopleByTrip = new Map<string, PersonRef[]>();
  const personById = new Map(input.people.map((p) => [p.id, p]));
  for (const tp of input.tripPeople) {
    const person = personById.get(tp.personId);
    if (!person) continue;
    const list = peopleByTrip.get(tp.tripId) ?? [];
    list.push(person);
    peopleByTrip.set(tp.tripId, list);
  }

  const photosByTrip = new Map<string, BuildPhoto[]>();
  for (const p of input.photos) {
    const list = photosByTrip.get(p.tripId) ?? [];
    list.push(p);
    photosByTrip.set(p.tripId, list);
  }

  const yearsMap = new Map<number, TimelineTrip[]>();
  for (const t of input.trips) {
    const year = Number(t.startDate.slice(0, 4));
    const tripPhotos = photosByTrip.get(t.id) ?? [];
    // The pin follows the cover photo (src/lib/trip-pin.ts).
    const pin = tripPin(t, tripPhotos);
    const entry: TimelineTrip = {
      id: t.id,
      title: t.title,
      description: t.description,
      startDate: t.startDate,
      endDate: t.endDate,
      locationName: t.locationName,
      lat: pin.lat,
      lng: pin.lng,
      people: peopleByTrip.get(t.id) ?? [],
      photoCount: tripPhotos.length,
      // Photo coordinates stay on the server; previews carry no location.
      previewPhotos: tripPhotos.slice(0, PREVIEW_COUNT).map(({ tripId: _t, lat: _a, lng: _o, ...p }) => p),
      coverPhotoId: t.coverPhotoId ?? tripPhotos[0]?.id ?? null,
      createdBy: t.createdBy,
      canManage: input.canManage(t),
    };
    const list = yearsMap.get(year) ?? [];
    list.push(entry);
    yearsMap.set(year, list);
  }

  return Array.from(yearsMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, trips: list }));
}
