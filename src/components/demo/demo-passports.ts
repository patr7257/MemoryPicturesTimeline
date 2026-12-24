// The passports of the example family, built from its vacations by the app's own
// rules. Pure. How a stamp looks is passed in: that catalog stays on the server.
import type { CountryMark } from "@/lib/countries";
import type { LoginFacts, PersonFacts, VacationFact } from "@/lib/passport/facts";
import { DAY_MS, dayOf } from "../../lib/passport/time";
import type { PassportView, StampDesign } from "@/lib/passport/types";
import { buildPassportView } from "../../lib/passport/view";
import type { RegionOf } from "@/lib/passport/xp";
import { resolvePersonColors } from "../../lib/person-colors";

type Trip = {
  id: string;
  title: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  locationName: string | null;
  coverPhotoId: string | null;
  createdBy: string | null;
  personIds: readonly string[];
  countryKey: string;
};
type Photo = { id: string; tripId: string; uploaderId: string; takenAt: Date; city: string | null; caption: string | null };
type Note = { tripId: string; photoId: string | null; authorId: string; createdAt: Date };

export type DemoPassportInput = {
  family: string;
  // The first one is the visitor's own.
  people: readonly { id: string; name: string; color: string | null }[];
  trips: readonly Trip[];
  photos: readonly Photo[];
  notes: readonly Note[];
  marksOf: (personId: string) => readonly CountryMark[];
  designOf: (countryKey: string) => StampDesign;
  regionOf: RegionOf;
};

// Everyone added their photos the day after taking them.
const addedAt = (p: Photo) => p.takenAt.getTime() + DAY_MS;
const noon = (day: string) => Date.parse(`${day}T12:00:00.000Z`);

// The example stands still two days after its last photo was added, so the
// newest vacation counts for "this week" whenever somebody looks.
// Without photos it goes by the vacations.
export function demoNow(photos: readonly Photo[], trips: readonly Trip[]): number {
  const added = photos.length > 0 ? photos.map(addedAt) : trips.map((t) => noon(t.endDate ?? t.startDate));
  return Math.max(...added) + 2 * DAY_MS;
}

// A little use of the app in the last weeks, for the ranks page.
function eventsOf(now: number): NonNullable<LoginFacts["events"]> {
  const event = (kind: NonNullable<LoginFacts["events"]>[number]["kind"], daysAgo: number, once = false) => {
    const createdAt = now - daysAgo * DAY_MS;
    const day = dayOf(createdAt);
    return { kind, key: once ? "once" : day, day, createdAt };
  };
  return [
    ...[23, 16, 15, 9, 8, 3, 2, 1, 0].map((d) => event("app_open", d)),
    event("slideshow_finished", 8),
    event("map_opened", 16, true),
    event("postcard_turned", 15, true),
    event("globe_flight", 9, true),
  ];
}

export function demoPassports(input: DemoPassportInput): PassportView[] {
  const { people, trips, photos, notes, designOf, regionOf } = input;
  const now = demoNow(photos, trips);

  const vacations = trips.map((t): VacationFact => {
    const own = photos.filter((p) => p.tripId === t.id);
    return {
      id: t.id,
      title: t.title,
      startDate: t.startDate,
      endDate: t.endDate,
      place: t.locationName,
      placeKey: t.countryKey,
      createdBy: t.createdBy,
      createdAt: own.length > 0 ? Math.min(...own.map(addedAt)) : noon(t.startDate),
      peopleCount: t.personIds.length,
      complete: Boolean(t.coverPhotoId && t.endDate && t.locationName && t.description),
      photos: own.map((p) => ({
        id: p.id,
        uploaderId: p.uploaderId,
        createdAt: addedAt(p),
        takenAt: p.takenAt.getTime(),
        located: true,
        countryKey: t.countryKey,
        city: p.city,
        hasCaption: Boolean(p.caption),
      })),
    };
  });
  const tripById = new Map(trips.map((t) => [t.id, t]));
  const began = Math.min(...vacations.map((v) => v.createdAt));

  const facts = new Map(
    people.map(({ id }, i): [string, PersonFacts] => {
      const tagged = vacations.filter((v) => tripById.get(v.id)!.personIds.includes(id));
      const written = notes.filter((n) => n.authorId === id);
      const touched = vacations.filter(
        (v) => v.createdBy === id || v.photos.some((p) => p.uploaderId === id) || written.some((n) => n.tripId === v.id),
      );
      const login: LoginFacts = {
        userIds: [id],
        touched,
        notes: written.map((n) => ({ tripId: n.tripId, photoId: n.photoId, createdAt: n.createdAt.getTime() })),
        pushSince: i === 0 ? began : null,
        passkeySince: i === 0 ? began : null,
        relatives: i === 0 ? people.slice(1).map(() => began) : [],
        events: i === 0 ? eventsOf(now) : [],
      };
      return [
        id,
        {
          personId: id,
          visited: input
            .marksOf(id)
            .filter((m) => m.status === "visited")
            .map((m) => {
              const first = tagged.filter((v) => v.placeKey === m.countryKey).map((v) => v.createdAt);
              return {
                countryKey: m.countryKey,
                year: m.year,
                byHand: first.length === 0,
                createdAt: first.length === 0 ? began : Math.min(...first),
              };
            }),
          vacations: tagged,
          login: touched.length > 0 ? login : null,
        },
      ];
    }),
  );

  const colors = resolvePersonColors(people);
  const ranked = people.map(({ id, name }) => ({ id, name, color: colors[id] }));
  return ranked.map((person, i) =>
    buildPassportView({
      person: { ...person, familyName: input.family },
      isOwn: i === 0,
      showLines: i === 0,
      viewerPersonId: people[0].id,
      rankingPeople: ranked,
      facts,
      visible: "all",
      now,
      designOf,
      regionOf,
    }),
  );
}
