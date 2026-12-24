import { describe, expect, it } from "vitest";

import type { CountryMark } from "@/lib/countries";
import type { StampDesign } from "@/lib/passport/types";

import { demoNow, demoPassports, type DemoPassportInput } from "./demo-passports";

const MAJA = "demo-person-maja";
const INGER = "demo-person-inger";
const DESIGN: StampDesign = { code2: null, code3: null, frame: 0, ink: 0, motif: null, shape: null };

const trip = (id: string, startDate: string, countryKey: string, personIds: string[]) => ({
  id: `demo-trip-${id}`,
  title: id,
  description: "A note",
  startDate,
  endDate: startDate,
  locationName: id,
  coverPhotoId: `demo-photo-${id}`,
  createdBy: MAJA,
  personIds,
  countryKey,
});
const photo = (id: string, takenAt: string, uploaderId = MAJA) => ({
  id: `demo-photo-${id}`,
  tripId: `demo-trip-${id}`,
  uploaderId,
  takenAt: new Date(takenAt),
  city: id,
  caption: null,
});
const visited = (countryKey: string, year: number): CountryMark => ({ countryKey, status: "visited", year });

const MARKS: Record<string, CountryMark[]> = {
  [MAJA]: [visited("380", 2012), visited("208", 2026), visited("724", 2005), { countryKey: "392", status: "wishlist", year: null }],
  [INGER]: [visited("208", 2026)],
};

const input: DemoPassportInput = {
  family: "The Holm family",
  people: [
    { id: MAJA, name: "Maja", color: null },
    { id: INGER, name: "Inger", color: null },
  ],
  trips: [trip("Rome", "2012-07-01", "380", [MAJA]), trip("Skagen", "2026-07-10", "208", [MAJA, INGER])],
  photos: [photo("Rome", "2012-07-01T10:00:00.000Z"), photo("Skagen", "2026-07-10T10:00:00.000Z")],
  notes: [{ tripId: "demo-trip-Rome", photoId: null, authorId: MAJA, createdAt: new Date("2012-08-01T10:00:00.000Z") }],
  marksOf: (id) => MARKS[id],
  designOf: () => DESIGN,
  regionOf: () => null,
};

describe("demoPassports", () => {
  const [maja, inger] = demoPassports(input);

  it("makes one passport per person, the first the visitor's own", () => {
    expect([maja.person.id, inger.person.id]).toEqual([MAJA, INGER]);
    expect([maja.isOwn, inger.isOwn]).toEqual([true, false]);
    expect(maja.xpLines).not.toBeNull();
    expect(inger.xpLines).toBeNull();
  });

  it("stamps the vacations and the countries marked by hand, never the wishlist", () => {
    expect(maja.stamps.map((s) => [s.countryKey, s.trip?.id ?? null])).toEqual([
      ["724", null],
      ["380", "demo-trip-Rome"],
      ["208", "demo-trip-Skagen"],
    ]);
    expect(inger.stamps.map((s) => s.countryKey)).toEqual(["208"]);
  });

  it("works before any photo is there", () => {
    const [first] = demoPassports({ ...input, photos: [] });
    expect(new Date(demoNow([], input.trips)).toISOString()).toBe("2026-07-12T12:00:00.000Z");
    expect(first.stamps).toHaveLength(3);
  });

  it("stands still just after the newest vacation, so it counts for this week", () => {
    expect(new Date(demoNow(input.photos, input.trips)).toISOString()).toBe("2026-07-13T10:00:00.000Z");
    expect(maja.ranking.map((r) => r.personId)).toEqual([MAJA, INGER]);
    expect(maja.ranking[0].weekXp).toBeGreaterThan(0);
    expect(maja.ranking[0].isViewer).toBe(true);
  });
});
