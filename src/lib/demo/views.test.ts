import { describe, expect, it } from "vitest";

import { DEMO_PHOTOS, DEMO_TRIPS } from "./data";
import {
  demoAllTripIds,
  demoCountries,
  demoCountryMarks,
  demoMapPhotos,
  demoSlideshow,
  demoTimeline,
  demoTrip,
  demoTripIds,
  demoVacations,
  parseDemoFilter,
} from "./views";

const tagged = (id: string) => DEMO_TRIPS.filter((t) => t.personIds.includes(id)).map((t) => t.id);

describe("the example's filter", () => {
  it("reads the example's ids and drops unknown ones", () => {
    const params = new URLSearchParams("person=demo-emil&person=nobody&person=demo-inger&match=all");
    expect(parseDemoFilter(params)).toEqual({
      selection: { personIds: ["demo-emil", "demo-inger"], match: "all" },
      bare: false,
    });
    expect(parseDemoFilter(new URLSearchParams()).bare).toBe(true);
  });

  it("matches any or all of several people", () => {
    const emil = tagged("demo-emil");
    const inger = tagged("demo-inger");
    const personIds = ["demo-emil", "demo-inger"];
    expect(demoTripIds({ personIds, match: "any" })).toEqual(new Set([...emil, ...inger]));
    expect(demoTripIds({ personIds, match: "all" })).toEqual(new Set(emil.filter((id) => inger.includes(id))));
    expect(demoTripIds().size).toBe(DEMO_TRIPS.length);
  });
});

describe("the example's views", () => {
  it("lists every vacation newest first with its photo count, nothing manageable", () => {
    const list = demoVacations();
    expect(list.map((t) => t.id)).toEqual(demoAllTripIds());
    expect(list[0].startDate >= list[list.length - 1].startDate).toBe(true);
    for (const item of list) {
      expect(item.photoCount).toBe(DEMO_PHOTOS.filter((p) => p.tripId === item.id).length);
      expect(item.canManage).toBe(false);
      expect(item.coverBlurhash).not.toBeNull();
    }
    expect(demoTimeline().totalTrips).toBe(DEMO_TRIPS.length);
  });

  it("builds one vacation with a pin, and nothing for an unknown id", () => {
    const page = demoTrip("demo-trip-skagen-2026");
    expect(page?.photos.length).toBeGreaterThan(0);
    expect(page?.pin).not.toBeNull();
    expect(page?.photos.every((p) => !p.canManage)).toBe(true);
    expect(demoTrip("demo-trip-nowhere")).toBeNull();
  });

  it("narrows the map and the slideshow to the chosen person", () => {
    const selection = { personIds: ["demo-emil"], match: "any" as const };
    const own = DEMO_PHOTOS.filter((p) => tagged("demo-emil").includes(p.tripId)).length;
    expect(demoMapPhotos(selection)).toHaveLength(own);
    expect(demoSlideshow(selection).photos).toHaveLength(own);
    expect(demoSlideshow(selection).vacations).toHaveLength(tagged("demo-emil").length);
    expect(demoMapPhotos()).toHaveLength(DEMO_PHOTOS.length);
  });

  it("shows countries read-only, and wishlists only for one person", () => {
    const rome = demoCountryMarks("demo-maja").find((m) => m.countryKey === "380");
    expect(rome).toEqual({ countryKey: "380", status: "visited", year: 2008 });

    const one = demoCountries({ selection: { personIds: ["demo-maja"], match: "any" }, bare: false });
    expect(one.view).toMatchObject({ mode: "single", tier: "view" });

    const all = demoCountries({ selection: { personIds: [], match: "any" }, bare: true });
    expect(all.view.mode).toBe("multi");
    if (all.view.mode !== "multi") return;
    for (const person of all.view.people) {
      const visited = demoCountryMarks(person.id).filter((m) => m.status === "visited");
      expect(person.visited).toEqual(visited.map((m) => m.countryKey));
    }
  });
});
