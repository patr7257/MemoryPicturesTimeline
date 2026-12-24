// Request and answer shapes of the reads under /api/cast: what is accepted, who
// is asking, and what the TV gets. Pure (lookups are passed in), tested in
// request.test.ts; the database side is in queries.ts.
import { isUuid } from "../access-policy";
import {
  buildVacationScreens,
  dateAndPlaceLine,
  OPEN_SETTINGS,
  shuffle,
  vacationDates,
  type SlideshowPhoto,
  type SlideshowVacation,
} from "../slideshow";
import { effectiveCover } from "../trip-pin";
import { readPass } from "./pass";
import type { CastPhoto, CastShow, CastSlide, CastSlideshowResponse, CastTrip } from "./protocol";

export const MAX_TRIP_IDS = 5;
const MAX_SEED = 0xffffffff;

export function castJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export function bearerPass(header: string | null): string | null {
  return /^Bearer (\S+)$/i.exec(header ?? "")?.[1] ?? null;
}

// The viewer behind a pass, looked up again on every read, so someone who may
// no longer sign in is refused at once.
export async function viewerFromPass<V>(
  header: string | null,
  deps: { secret: string; now: Date; loadViewer: (userId: string) => Promise<V | null> },
): Promise<{ viewer: V; expiresAt: string } | null> {
  const pass = bearerPass(header);
  const read = pass ? readPass(pass, deps.secret, deps.now) : null;
  if (!read) return null;
  const viewer = await deps.loadViewer(read.userId);
  return viewer ? { viewer, expiresAt: read.expiresAt } : null;
}

// Null when any entry is not a uuid: a bad id is never dropped, since a list
// that shrinks to nothing could read as "everything".
function uuidList(value: string): string[] | null {
  const ids = value.split(",");
  return ids.every(isUuid) ? Array.from(new Set(ids.map((id) => id.toLowerCase()))) : null;
}

export function parseTripIds(params: URLSearchParams): string[] | null {
  const values = params.getAll("ids");
  if (values.length !== 1 || values[0].split(",").length > MAX_TRIP_IDS) return null;
  return uuidList(values[0]);
}

// Never the original.
export function parseImageSize(size: string): "400" | "1200" | null {
  return size === "400" || size === "1200" ? size : null;
}

function oneOf<T extends string>(params: URLSearchParams, name: string, known: readonly T[]): T | null {
  const values = params.getAll(name);
  return values.length === 1 ? (known.find((k) => k === values[0]) ?? null) : null;
}

function parseSeed(params: URLSearchParams): number | null {
  const values = params.getAll("seed");
  if (values.length !== 1 || !/^\d{1,10}$/.test(values[0])) return null;
  const seed = Number(values[0]);
  return seed <= MAX_SEED ? seed : null;
}

// No people, or an empty list, is every visible vacation (the contract).
// Anything present but malformed is refused.
function parseScope(params: URLSearchParams): CastShow["scope"] | null {
  const tripIds = params.getAll("tripId");
  const personIds = params.getAll("personIds");
  if (tripIds.length + personIds.length > 1) return null;
  if (tripIds.length === 1) return isUuid(tripIds[0]) ? { tripId: tripIds[0].toLowerCase() } : null;
  const ids = personIds.length === 0 || personIds[0] === "" ? [] : uuidList(personIds[0]);
  const familyIds = params.getAll("familyId");
  const matches = params.getAll("match");
  if (!ids || familyIds.length > 1 || matches.length > 1) return null;
  if (familyIds.length === 1 && !isUuid(familyIds[0])) return null;
  if (matches.length === 1 && matches[0] !== "all") return null;
  return {
    personIds: ids,
    ...(familyIds.length === 1 ? { familyId: familyIds[0].toLowerCase() } : {}),
    ...(matches.length === 1 ? { match: "all" as const } : {}),
  };
}

export type SlideshowQuery = Pick<CastShow, "kind" | "scope" | "order" | "vacationShow" | "seed">;

export function parseSlideshowQuery(params: URLSearchParams): SlideshowQuery | null {
  const kind = oneOf(params, "kind", ["photo", "vacation"]);
  const order = oneOf(params, "order", ["time", "shuffle"]);
  const vacationShow = oneOf(params, "vacationShow", ["selected", "all"]);
  const seed = parseSeed(params);
  const scope = parseScope(params);
  if (!kind || !order || !vacationShow || seed === null || !scope) return null;
  return { kind, scope, order, vacationShow, seed };
}

// For someone whose plan does not hold dates and notes on the TV.
export const withoutInfo = (photo: CastPhoto): CastPhoto => ({
  ...photo,
  takenAt: null,
  city: null,
  country: null,
  caption: null,
  comments: [],
  line: null,
});

// The slideshow as this person may play it, whatever the phone asked for.
export function castShow(
  source: Parameters<typeof castSlides>[0],
  query: Pick<CastShow, "order" | "vacationShow" | "seed">,
  ownWay: boolean,
): CastSlideshowResponse {
  if (ownWay) return { slides: castSlides(source, query) };
  const { order, showInfo, seconds } = OPEN_SETTINGS;
  return {
    slides: castSlides(source, { ...query, order }).map((s) => (s.kind === "photo" ? { ...s, photo: withoutInfo(s.photo) } : s)),
    settings: { showInfo, seconds },
  };
}

export const castPhoto = (photo: SlideshowPhoto): CastPhoto => ({ ...photo, line: dateAndPlaceLine(photo) });

// `photos` in the order the vacation page shows them. The people are the ones
// tagged on a vacation the viewer may open, as on the timeline.
export function castTrip(
  trip: {
    id: string;
    title: string;
    startDate: string;
    endDate: string | null;
    locationName: string | null;
    coverPhotoId: string | null;
  },
  photos: readonly { id: string }[],
  people: readonly { name: string }[],
): CastTrip {
  return {
    id: trip.id,
    title: trip.title,
    dates: vacationDates(trip.startDate, trip.endDate),
    place: trip.locationName,
    people: people.map((p) => p.name).sort((a, b) => a.localeCompare(b, "en")),
    coverPhotoId: effectiveCover(trip.coverPhotoId, photos)?.id ?? null,
  };
}

// The slides in playing order, by the same rules as the slideshow in the app.
export function castSlides(
  source: { kind: "photo"; photos: SlideshowPhoto[] } | { kind: "vacation"; vacations: SlideshowVacation[] },
  opts: Pick<CastShow, "order" | "vacationShow" | "seed">,
): CastSlide[] {
  if (source.kind === "photo") {
    const photos = opts.order === "shuffle" ? shuffle(source.photos, opts.seed) : source.photos;
    return photos.map((p) => ({ key: p.id, kind: "photo", photo: castPhoto(p) }));
  }
  return buildVacationScreens(source.vacations, {
    show: opts.vacationShow,
    order: opts.order,
    seed: opts.seed,
  }).map((screen) => ({
    key: screen.key,
    kind: "vacation",
    screen,
    dates: vacationDates(screen.vacation.startDate, screen.vacation.endDate),
  }));
}
