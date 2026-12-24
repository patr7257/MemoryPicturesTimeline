// Turns the example's data into the props the app's components take. Pure and
// safe in the browser: no database, no session, no server-only module (type
// imports from such modules are erased at build time).
import type { CountriesViewProps } from "@/components/countries/CountriesView";
import { filterTripIds, type FamilyFacts, type TripFilter } from "@/lib/active-family";
import type { CommentView } from "@/lib/comment-queries";
import type { CountryMark } from "@/lib/countries";
import type { FamilyWithMembers, PersonChoice } from "@/lib/family-queries";
import type { StorageInfo } from "@/lib/family-storage";
import type { OwnFamily } from "@/lib/own-family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import {
  MAX_PEOPLE_FILTER,
  parseMatch,
  resolveFilter,
  type FilterSelection,
  type ResolvedFilter,
} from "@/lib/person-filter";
import type { MapPhoto } from "@/lib/photo-clusters";
import type { TripPhotoView } from "@/lib/photo-queries";
import { sortByTime, type SlideshowPhoto, type SlideshowVacation } from "@/lib/slideshow";
import { buildTimeline, type TimelineYear } from "@/lib/timeline-build";
import { tripPin, type Pin } from "@/lib/trip-pin";
import type { VacationListItem } from "@/lib/vacations-view";

import {
  DEMO_COUNTRY_MARKS,
  DEMO_FAMILY,
  DEMO_NOTES,
  DEMO_PEOPLE,
  DEMO_PHOTOS,
  DEMO_TRIPS,
  type DemoPhoto,
  type DemoTrip,
} from "./data";

const byName = <T extends { name: string }>(list: readonly T[]) =>
  [...list].sort((a, b) => a.name.localeCompare(b.name, "da"));

// Stable, so vacations on the same day keep the order of the data.
const newestFirst = [...DEMO_TRIPS].sort((a, b) => b.startDate.localeCompare(a.startDate));

// Every photo oldest first.
const photosByTime = [...DEMO_PHOTOS].sort((a, b) => a.takenAt.getTime() - b.takenAt.getTime());

const tripById = new Map(DEMO_TRIPS.map((t) => [t.id, t]));

const photosOf = (tripId: string): DemoPhoto[] => photosByTime.filter((p) => p.tripId === tripId);

const tripTags = DEMO_TRIPS.flatMap((t) => t.personIds.map((personId) => ({ tripId: t.id, personId })));

const personName = new Map(DEMO_PEOPLE.map((p) => [p.id, p.name]));

// The five of them in name order, as getVisiblePeople returns people.
export function demoPeople(): PersonChoice[] {
  return byName(DEMO_PEOPLE).map(({ id, name, color }) => ({ id, name, color }));
}

// The one family, in the shape getViewerFamilies returns.
export function demoFamily(): FamilyWithMembers {
  return { ...DEMO_FAMILY, memberIds: demoPeople().map((p) => p.id), selfRun: false };
}

const families: FamilyFacts[] = [demoFamily()];

type ParamReader = { get(name: string): string | null; getAll(name: string): string[] };

// Reads the filter from the example's URL. person-filter.ts keeps only uuids,
// so the example's ids are read here. `bare`: the URL says nothing about people.
export function parseDemoFilter(params: ParamReader): { selection: FilterSelection; bare: boolean } {
  const ids = params.getAll("person");
  const personIds = [...new Set(ids)].filter((id) => personName.has(id)).slice(0, MAX_PEOPLE_FILTER);
  return {
    selection: { personIds, match: parseMatch(params.get("match") ?? undefined) },
    bare: ids.length === 0 && params.get("pick") === null,
  };
}

const EVERYTHING: FilterSelection = { personIds: [], match: "any" };

// The selection limited to the family's people, as the pages hand it to PeopleFilter.
export function demoResolveFilter(selection: FilterSelection = EVERYTHING): ResolvedFilter {
  return resolveFilter({ selection, people: demoPeople() });
}

// The ids of the vacations the selection matches.
export function demoTripIds(selection: FilterSelection = EVERYTHING): Set<string> {
  const filter: TripFilter = { familyId: DEMO_FAMILY.id, ...demoResolveFilter(selection).selection };
  return filterTripIds(
    DEMO_TRIPS.map((t) => ({ id: t.id, familyId: DEMO_FAMILY.id, personIds: t.personIds })),
    families,
    filter,
  );
}

// What getTimelineData returns, for TimelineView and the globe. Nothing can be managed.
export function demoTimeline(selection: FilterSelection = EVERYTHING): { years: TimelineYear[]; totalTrips: number } {
  const ids = demoTripIds(selection);
  const trips = newestFirst.filter((t) => ids.has(t.id));
  const years = buildTimeline({
    trips,
    tripPeople: tripTags,
    people: demoPeople().map(({ id, name }) => ({ id, name })),
    photos: photosByTime.map((p) => ({
      id: p.id,
      tripId: p.tripId,
      width: p.width,
      height: p.height,
      blurhash: p.blurhash,
      takenAt: p.takenAt,
      city: p.city,
      caption: p.caption,
      lat: p.lat,
      lng: p.lng,
    })),
    canManage: () => false,
  });
  return { years, totalTrips: trips.length };
}

// The list VacationsOverview takes: every vacation, newest first. The page
// filters it with demoResolveFilter(...).effective, as the real one does.
export function demoVacations(): VacationListItem[] {
  return demoTimeline().years.flatMap((y) =>
    y.trips.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      startDate: t.startDate,
      endDate: t.endDate,
      locationName: t.locationName,
      people: t.people,
      photoCount: t.photoCount,
      coverPhotoId: t.coverPhotoId,
      coverBlurhash: DEMO_PHOTOS.find((p) => p.id === t.coverPhotoId)?.blurhash ?? null,
      canManage: false,
    })),
  );
}

// The photos of the map tab, oldest first.
export function demoMapPhotos(selection: FilterSelection = EVERYTHING): MapPhoto[] {
  const ids = demoTripIds(selection);
  return photosByTime
    .filter((p) => ids.has(p.tripId))
    .map((p) => ({
      id: p.id,
      tripId: p.tripId,
      tripTitle: tripById.get(p.tripId)!.title,
      lat: p.lat,
      lng: p.lng,
      takenAt: p.takenAt,
      city: p.city,
    }));
}

// Every vacation id, for generateStaticParams.
export function demoAllTripIds(): string[] {
  return newestFirst.map((t) => t.id);
}

export type DemoTripPage = {
  trip: Pick<DemoTrip, "id" | "title" | "description" | "startDate" | "endDate" | "locationName">;
  people: { id: string; name: string }[];
  photos: TripPhotoView[];
  comments: CommentView[];
  pin: Pin;
};

// What TripHeader and TripOverview take for one vacation, or null for an unknown id.
export function demoTrip(tripId: string): DemoTripPage | null {
  const trip = tripById.get(tripId);
  if (!trip) return null;
  const photos = photosOf(tripId);
  const { id, title, description, startDate, endDate, locationName } = trip;
  return {
    trip: { id, title, description, startDate, endDate, locationName },
    people: demoPeople()
      .filter((p) => trip.personIds.includes(p.id))
      .map(({ id, name }) => ({ id, name })),
    photos: photos.map((p) => ({
      id: p.id,
      width: p.width,
      height: p.height,
      blurhash: p.blurhash,
      takenAt: p.takenAt,
      city: p.city,
      country: p.country,
      lat: p.lat,
      lng: p.lng,
      locationInferred: false,
      caption: p.caption,
      uploaderId: p.uploaderId,
      uploaderName: personName.get(p.uploaderId) ?? "Someone",
      canManage: false,
    })),
    comments: demoComments(tripId),
    pin: tripPin(trip, photos),
  };
}

// The notes of one vacation, oldest first. None can be deleted.
export function demoComments(tripId: string): CommentView[] {
  return DEMO_NOTES.filter((n) => n.tripId === tripId)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((n) => ({ ...n, authorName: personName.get(n.authorId) ?? "Someone", canDelete: false }));
}

// The photos and vacations SlideshowLauncher takes. Its `scope` is
// { personIds: selection.personIds }.
export function demoSlideshow(selection: FilterSelection = EVERYTHING): {
  photos: SlideshowPhoto[];
  vacations: SlideshowVacation[];
} {
  const ids = demoTripIds(selection);
  const trips = [...newestFirst].reverse().filter((t) => ids.has(t.id));
  const photos = sortByTime(
    trips.flatMap((t) =>
      photosOf(t.id).map((p) => ({
        id: p.id,
        width: p.width,
        height: p.height,
        takenAt: p.takenAt.toISOString(),
        city: p.city,
        country: p.country,
        caption: p.caption,
        tripId: t.id,
        tripTitle: t.title,
        tripStartDate: t.startDate,
        comments: demoComments(t.id)
          .filter((c) => c.photoId === p.id)
          .map((c) => ({ authorName: c.authorName, body: c.body })),
      })),
    ),
  );
  const vacations = trips.map((t) => ({
    id: t.id,
    title: t.title,
    startDate: t.startDate,
    endDate: t.endDate,
    locationName: t.locationName,
    note: t.description,
    coverPhotoId: t.coverPhotoId,
    photos: photosOf(t.id).map((p) => ({ id: p.id, caption: p.caption })),
  }));
  return { photos, vacations };
}

// One person's marks: every country of a vacation they were on (with the year
// of the first), then the ones written down by hand.
export function demoCountryMarks(personId: string): CountryMark[] {
  const marks = new Map<string, CountryMark>();
  for (const t of [...newestFirst].reverse()) {
    if (!t.personIds.includes(personId) || marks.has(t.countryKey)) continue;
    marks.set(t.countryKey, { countryKey: t.countryKey, status: "visited", year: Number(t.startDate.slice(0, 4)) });
  }
  for (const m of DEMO_COUNTRY_MARKS) {
    if (m.personId !== personId || marks.has(m.countryKey)) continue;
    marks.set(m.countryKey, { countryKey: m.countryKey, status: m.status, year: m.year });
  }
  return [...marks.values()].sort((a, b) => a.countryKey.localeCompare(b.countryKey));
}

// The props of CountriesView for a parsed URL (parseDemoFilter). A bare URL
// shows everyone; one person shows their visited and wishlist, read-only;
// several show visited only, in their colours. Key the view on the selection.
export function demoCountries(input: { selection: FilterSelection; bare: boolean }): {
  resolved: ResolvedFilter;
  view: CountriesViewProps;
} {
  const people = demoPeople();
  const selection: FilterSelection = input.bare
    ? { personIds: people.map((p) => p.id), match: "any" }
    : input.selection;
  const resolved = demoResolveFilter(selection);
  const effective = resolved.effective ?? [];

  if (effective.length === 0) return { resolved, view: { mode: "empty", message: "Pick people to see their map." } };
  if (effective.length === 1) {
    const [id] = effective;
    const person = { id, name: personName.get(id) ?? "" };
    return { resolved, view: { mode: "single", person, tier: "view", marks: demoCountryMarks(id) } };
  }
  const colors = resolvePersonColors(people);
  return {
    resolved,
    view: {
      mode: "multi",
      people: effective.map((id) => ({
        id,
        name: personName.get(id) ?? "",
        color: colors[id],
        visited: demoCountryMarks(id)
          .filter((m) => m.status === "visited")
          .map((m) => m.countryKey),
      })),
    },
  };
}

export type DemoFamilyView = {
  families: FamilyWithMembers[];
  people: PersonChoice[];
  hasPerson: boolean;
  storage: Record<string, StorageInfo>;
  own: OwnFamily[];
  counts: Record<string, string>;
};

// The props of FamilyView. No storage line: the example has no plan.
export function demoFamilyView(): DemoFamilyView {
  return { families: [demoFamily()], people: demoPeople(), hasPerson: true, storage: {}, own: [], counts: {} };
}
