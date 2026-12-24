import { describe, expect, it, vi } from "vitest";

import { signPass } from "./pass";
import {
  bearerPass,
  castJson,
  castPhoto,
  castShow,
  castSlides,
  castTrip,
  parseImageSize,
  parseSlideshowQuery,
  parseTripIds,
  viewerFromPass,
} from "./request";
import type { SlideshowPhoto, SlideshowVacation } from "../slideshow";

const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const params = (query: string): URLSearchParams => new URLSearchParams(query);

describe("bearerPass", () => {
  it("reads the pass from the Authorization header only in the Bearer form", () => {
    expect(bearerPass("Bearer a.b")).toBe("a.b");
    expect(bearerPass("bearer a.b")).toBe("a.b");
    for (const bad of [null, "", "Bearer", "Bearer ", "a.b", "Basic a.b", "Bearer a.b c"]) {
      expect(bearerPass(bad)).toBeNull();
    }
  });
});

describe("viewerFromPass", () => {
  const secret = "test-secret";
  const now = new Date("2026-12-22T10:00:00.000Z");
  const { pass, expiresAt } = signPass("user-1", secret, now);

  it("resolves the person in the pass again on every read", async () => {
    const loadViewer = vi.fn(async (userId: string) => ({ userId }));
    expect(await viewerFromPass(`Bearer ${pass}`, { secret, now, loadViewer })).toEqual({
      viewer: { userId: "user-1" },
      expiresAt,
    });
    expect(loadViewer).toHaveBeenCalledWith("user-1");
  });

  it("refuses a valid pass of someone who may no longer sign in", async () => {
    expect(await viewerFromPass(`Bearer ${pass}`, { secret, now, loadViewer: async () => null })).toBeNull();
  });

  it("looks nobody up without a valid pass", async () => {
    const loadViewer = vi.fn(async (userId: string) => ({ userId }));
    const later = new Date("2026-12-22T22:00:00.000Z");
    expect(await viewerFromPass(null, { secret, now, loadViewer })).toBeNull();
    expect(await viewerFromPass("Bearer nope", { secret, now, loadViewer })).toBeNull();
    expect(await viewerFromPass(`Bearer ${pass}`, { secret, now: later, loadViewer })).toBeNull();
    expect(loadViewer).not.toHaveBeenCalled();
  });
});

describe("castJson", () => {
  it("is never cached, whatever the status", async () => {
    const res = castJson({ error: "Not found" }, 404);
    expect(res.status).toBe(404);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ error: "Not found" });
    expect(castJson({}).status).toBe(200);
  });
});

describe("parseTripIds", () => {
  it("takes one to five uuids, in order, each once", () => {
    expect(parseTripIds(params(`ids=${id(2)},${id(1)},${id(2)}`))).toEqual([id(2), id(1)]);
    expect(parseTripIds(params(`ids=${[1, 2, 3, 4, 5].map(id).join(",")}`))).toHaveLength(5);
    expect(parseTripIds(params("ids=ABCDEF00-0000-4000-8000-000000000001"))).toEqual([
      "abcdef00-0000-4000-8000-000000000001",
    ]);
  });

  it("refuses none, more than five, anything malformed and a repeated parameter", () => {
    for (const bad of [
      "",
      "ids=",
      "ids=,",
      "ids=nope",
      `ids=${id(1)},nope`,
      `ids=${id(1)},`,
      `ids=${[1, 2, 3, 4, 5, 6].map(id).join(",")}`,
      `ids=${id(1)}&ids=${id(2)}`,
    ]) {
      expect(parseTripIds(params(bad)), bad).toBeNull();
    }
  });
});

describe("parseImageSize", () => {
  it("knows 400 and 1200, never the original", () => {
    expect(parseImageSize("400")).toBe("400");
    expect(parseImageSize("1200")).toBe("1200");
    for (const bad of ["orig", "", "0400", "800"]) expect(parseImageSize(bad)).toBeNull();
  });
});

describe("parseSlideshowQuery", () => {
  const base = "kind=photo&order=shuffle&vacationShow=all&seed=7";

  it("reads a show for one vacation, for some people and for everything", () => {
    const common = { kind: "photo", order: "shuffle", vacationShow: "all", seed: 7 };
    expect(parseSlideshowQuery(params(`${base}&tripId=${id(1)}`))).toEqual({ ...common, scope: { tripId: id(1) } });
    expect(parseSlideshowQuery(params(`${base}&personIds=${id(1)},${id(2)}`))).toEqual({
      ...common,
      scope: { personIds: [id(1), id(2)] },
    });
    expect(parseSlideshowQuery(params(`${base}&personIds=${id(1)},${id(2)}&familyId=${id(3)}&match=all`))).toEqual({
      ...common,
      scope: { personIds: [id(1), id(2)], familyId: id(3), match: "all" },
    });
    // The contract: an empty list of people is every visible vacation.
    expect(parseSlideshowQuery(params(`${base}&personIds=`))).toEqual({ ...common, scope: { personIds: [] } });
    expect(parseSlideshowQuery(params(base))).toEqual({ ...common, scope: { personIds: [] } });
  });

  it("refuses malformed people or a malformed vacation instead of showing everything", () => {
    for (const bad of [
      "personIds=nope",
      "familyId=nope",
      "match=any",
      `familyId=${id(1)}&familyId=${id(2)}`,
      "personIds=,",
      "personIds=%20",
      `personIds=${id(1)},nope`,
      `personIds=${id(1)},`,
      `personIds=&personIds=${id(1)}`,
      "tripId=",
      "tripId=nope",
      `tripId=${id(1)},${id(2)}`,
      `tripId=${id(1)}&tripId=${id(2)}`,
      `tripId=${id(1)}&personIds=${id(2)}`,
      `tripId=${id(1)}&personIds=`,
    ]) {
      expect(parseSlideshowQuery(params(`${base}&${bad}`)), bad).toBeNull();
    }
  });

  it("refuses unknown and missing kinds, orders and vacation shows", () => {
    for (const bad of [
      "",
      "order=time&vacationShow=all&seed=7",
      "kind=video&order=time&vacationShow=all&seed=7",
      "kind=photo&order=random&vacationShow=all&seed=7",
      "kind=photo&order=time&vacationShow=some&seed=7",
      "kind=photo&order=time&seed=7",
      "kind=toString&order=time&vacationShow=all&seed=7",
    ]) {
      expect(parseSlideshowQuery(params(bad)), bad).toBeNull();
    }
  });

  it("takes a seed from 0 to 4294967295", () => {
    const seedOf = (seed: string) =>
      parseSlideshowQuery(params(`kind=vacation&order=time&vacationShow=selected&seed=${seed}`))?.seed ?? null;
    expect(seedOf("0")).toBe(0);
    expect(seedOf("4294967295")).toBe(4294967295);
    for (const bad of ["", "-1", "1.5", "1e3", "0x10", "%2B1", "4294967296", "99999999999999999999", "NaN"]) {
      expect(seedOf(bad), bad).toBeNull();
    }
  });
});

const photo = (n: number, over: Partial<SlideshowPhoto> = {}): SlideshowPhoto => ({
  id: id(n),
  width: 4,
  height: 3,
  takenAt: "2019-07-12T10:00:00.000Z",
  city: "Lisbon",
  country: "Portugal",
  caption: null,
  tripId: id(100),
  tripTitle: "Lisbon",
  tripStartDate: "2019-07-12",
  comments: [],
  ...over,
});

describe("castPhoto", () => {
  it("adds the date and place line, or null when both are unknown", () => {
    expect(castPhoto(photo(1))).toEqual({ ...photo(1), line: "12 July 2019 - Lisbon, Portugal" });
    expect(castPhoto(photo(1, { takenAt: null, city: null, country: null })).line).toBeNull();
  });
});

describe("castTrip", () => {
  const trip = {
    id: id(100),
    title: "Lisbon",
    startDate: "2019-07-12",
    endDate: "2019-07-19",
    locationName: "Portugal",
    coverPhotoId: id(2),
    description: "a note",
    createdBy: "user-1",
  };

  it("carries only what the TV shows, people by name and never by id", () => {
    const people = [
      { id: id(11), name: "Cleo" },
      { id: id(10), name: "Anna" },
    ];
    expect(castTrip(trip, [{ id: id(1) }, { id: id(2) }], people)).toEqual({
      id: id(100),
      title: "Lisbon",
      dates: "12 - 19 July 2019",
      place: "Portugal",
      people: ["Anna", "Cleo"],
      coverPhotoId: id(2),
    });
  });

  it("falls back to the first photo when the cover is not in the vacation", () => {
    expect(castTrip({ ...trip, coverPhotoId: id(9) }, [{ id: id(1) }], []).coverPhotoId).toBe(id(1));
    expect(castTrip({ ...trip, coverPhotoId: null }, [], []).coverPhotoId).toBeNull();
  });
});

describe("castShow", () => {
  const photos = [1, 2, 3, 4, 5, 6].map((n) => photo(n));
  const asked = { order: "time", vacationShow: "all", seed: 3 } as const;

  it("plays what was asked for with the plan", () => {
    expect(castShow({ kind: "photo", photos }, asked, true)).toEqual({ slides: castSlides({ kind: "photo", photos }, asked) });
  });

  it("without it: shuffled, seven seconds, and no date or note leaves the server", () => {
    const show = castShow({ kind: "photo", photos }, asked, false);
    expect(show.settings).toEqual({ showInfo: false, seconds: 7 });
    expect(show.slides.map((s) => s.key)).toEqual(castSlides({ kind: "photo", photos }, { ...asked, order: "shuffle" }).map((s) => s.key));
    for (const s of show.slides) {
      if (s.kind !== "photo") throw new Error("a photo show");
      expect(s.photo).toMatchObject({ line: null, caption: null, comments: [], takenAt: null, city: null, country: null });
    }
  });
});

describe("castSlides", () => {
  const photos = [1, 2, 3, 4, 5, 6].map((n) => photo(n));
  const vacation = (n: number, count: number): SlideshowVacation => ({
    id: id(n),
    title: `Vacation ${n}`,
    startDate: `20${n}-07-12`,
    endDate: null,
    locationName: null,
    note: null,
    coverPhotoId: null,
    photos: Array.from({ length: count }, (_, i) => ({ id: id(n * 100 + i), caption: null })),
  });
  const keys = (slides: { key: string }[]): string[] => slides.map((s) => s.key);

  it("keeps photos in time order, and mixes them the same way for the same seed", () => {
    const time = castSlides({ kind: "photo", photos }, { order: "time", vacationShow: "all", seed: 1 });
    expect(keys(time)).toEqual(photos.map((p) => p.id));
    expect(time[0]).toEqual({ key: id(1), kind: "photo", photo: castPhoto(photo(1)) });

    const mix = (seed: number) =>
      keys(castSlides({ kind: "photo", photos }, { order: "shuffle", vacationShow: "all", seed }));
    expect(mix(1)).toEqual(mix(1));
    expect(mix(1)).not.toEqual(mix(2));
    expect([...mix(1)].sort()).toEqual(keys(time));
  });

  it("builds vacation screens with their dates, oldest first, without empty vacations", () => {
    const vacations = [vacation(20, 5), vacation(19, 2), vacation(18, 0)];
    const slides = castSlides({ kind: "vacation", vacations }, { order: "time", vacationShow: "all", seed: 0 });
    expect(keys(slides)).toEqual([`${id(19)}:1`, `${id(20)}:1`, `${id(20)}:2`]);
    expect(slides[0]).toMatchObject({ kind: "vacation", dates: "July 2019", screen: { part: 1, parts: 1 } });
    expect(
      castSlides({ kind: "vacation", vacations }, { order: "time", vacationShow: "selected", seed: 0 }),
    ).toHaveLength(2);
  });
});
