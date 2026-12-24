import { describe, expect, it } from "vitest";

import { buildStamps, redactStamps } from "./stamps";
import { ms, person, photo, photosIn, TODAY, trip, visited } from "./test-facts";
import type { Stamp } from "./types";

const DK = "208";
const IT = "380";
const FR = "250";
const brief = (stamps: Stamp[]) =>
  stamps.map((s) => [s.countryKey, s.date.kind === "day" ? s.date.date : s.date.kind === "year" ? s.date.year : null, s.visit]);

describe("buildStamps", () => {
  it("one stamp per vacation and country, by date, then first photo, then key", () => {
    const facts = person({
      visited: [visited(DK), visited(IT), visited(FR)],
      vacations: [
        trip("later", "2024-07-01", [
          photo({ countryKey: IT, takenAt: ms("2024-07-05T10:00:00Z") }),
          photo({ countryKey: FR, takenAt: ms("2024-07-02T10:00:00Z") }),
          photo({ countryKey: IT, takenAt: ms("2024-07-01T10:00:00Z") }),
        ]),
        trip("tie", "2020-01-01", [...photosIn(IT, 1), ...photosIn(DK, 1)]),
      ],
    });
    expect(brief(buildStamps(facts, TODAY))).toEqual([
      [DK, "2020-01-01", 1],
      [IT, "2020-01-01", 1],
      [IT, "2024-07-01", 2],
      [FR, "2024-07-01", 1],
    ]);
  });

  it("a year only stamp comes before that year's dated ones, an undated one last", () => {
    const facts = person({
      visited: [visited(DK, 2020), visited(FR), visited(IT, 2020)],
      vacations: [trip("t", "2020-01-01", photosIn(IT, 1))],
    });
    expect(brief(buildStamps(facts, TODAY))).toEqual([
      [DK, 2020, 1],
      [IT, "2020-01-01", 1],
      [FR, null, 1],
    ]);
  });

  it("only a year set by hand before the first vacation gets its own stamp", () => {
    const vacations = [trip("t", "2020-05-01", photosIn(IT, 1))];
    const with_ = (year: number, byHand: boolean) => brief(buildStamps(person({ visited: [visited(IT, year, byHand)], vacations }), TODAY));
    expect(with_(2010, true)).toEqual([[IT, 2010, 1], [IT, "2020-05-01", 2]]);
    expect(with_(2010, false)).toEqual([[IT, "2020-05-01", 1]]);
    expect(with_(2020, true)).toEqual([[IT, "2020-05-01", 1]]);
  });

  it("a country without a visited row (dismissed, wishlist or unknown) gives none", () => {
    expect(buildStamps(person({ vacations: [trip("t", "2020-05-01", photosIn(IT, 2))] }), TODAY)).toEqual([]);
  });

  it("a vacation counts from its first day, and a country known only from a coming one waits", () => {
    const vacations = [trip("soon", "2026-12-25", photosIn(IT, 1))];
    const facts = person({ visited: [visited(IT, 2026)], vacations });
    expect(buildStamps(facts, TODAY)).toEqual([]);
    expect(brief(buildStamps(facts, "2026-12-25"))).toEqual([[IT, "2026-12-25", 1]]);
    // A note on the row marks it as edited; that must not bring the stamp forward.
    expect(buildStamps(person({ visited: [visited(IT, 2026, true)], vacations }), TODAY)).toEqual([]);
    // An earlier year by hand is a source of its own.
    expect(brief(buildStamps(person({ visited: [visited(IT, 2001, true)], vacations }), TODAY))).toEqual([[IT, 2001, 1]]);
  });

  it("uses the vacation's own place only without a located photo", () => {
    const place = { placeKey: DK, place: "Skagen" };
    const rows = [visited(DK, 2019), visited(IT, 2019)];
    const none = buildStamps(person({ visited: rows.slice(0, 1), vacations: [trip("a", "2019-01-01", photosIn(null, 2), place)] }), TODAY);
    expect(none.map((s) => [s.countryKey, s.place])).toEqual([[DK, "Skagen"]]);
    const some = buildStamps(person({ visited: rows, vacations: [trip("a", "2019-02-01", photosIn(IT, 1), place)] }), TODAY);
    expect(brief(some)).toEqual([[DK, 2019, 1], [IT, "2019-02-01", 1]]);
    // Located, but at sea: the leftover place is not used.
    const sea = buildStamps(person({ visited: rows.slice(0, 1), vacations: [trip("a", "2019-02-01", [photo({ located: true })], place)] }), TODAY);
    expect(brief(sea)).toEqual([[DK, 2019, 1]]);
  });

  it("the look of a stamp does not change when an older vacation is added", () => {
    const newer = trip("newer", "2020-05-01", photosIn(IT, 1));
    const older = trip("older", "2010-05-01", photosIn(IT, 1));
    const variant = (vacations: (typeof newer)[]) =>
      buildStamps(person({ visited: [visited(IT)], vacations }), TODAY).find((s) => s.trip?.id === "newer")?.variant;
    expect(variant([newer, older])).toBe(variant([newer]));
  });
});

describe("redactStamps", () => {
  const facts = person({
    visited: [visited(IT, 2015), visited(FR, 2018)],
    vacations: [
      trip("secret", "2015-03-02", photosIn(IT, 1, { city: "Hidden city" }), { title: "Hidden title", place: "Hidden place" }),
      trip("open", "2018-06-01", [...photosIn(IT, 1), ...photosIn(FR, 1)]),
      trip("secret-2", "2019-08-09", photosIn(FR, 1)),
    ],
  });

  it("drops hidden vacations and counts visits afterwards", () => {
    expect(brief(redactStamps(facts, new Set(["open"]), TODAY))).toEqual([[FR, "2018-06-01", 1], [IT, "2018-06-01", 1]].sort());
  });

  it("falls back to the visited row for a country with only hidden vacations", () => {
    const stamps = redactStamps(facts, new Set(), TODAY);
    expect(brief(stamps)).toEqual([[IT, 2015, 1], [FR, 2018, 1]]);
    const text = JSON.stringify(stamps);
    for (const secret of ["secret", "Hidden", "2015-03", "2019"]) expect(text).not.toContain(secret);
  });

  it("changes nothing for someone who sees everything", () => {
    expect(redactStamps(facts, "all", TODAY)).toEqual(buildStamps(facts, TODAY));
  });
});
