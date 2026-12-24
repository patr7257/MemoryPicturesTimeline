import { describe, expect, it } from "vitest";

import { buildTimeline, type BuildPhoto, type BuildTrip } from "./timeline-build";

const trip = (id: string, startDate: string, over: Partial<BuildTrip> = {}): BuildTrip => ({
  id,
  title: id,
  description: null,
  startDate,
  endDate: null,
  locationName: null,
  lat: 1,
  lng: 2,
  coverPhotoId: null,
  createdBy: null,
  ...over,
});

const photo = (id: string, tripId: string, lat: number | null = null): BuildPhoto => ({
  id,
  tripId,
  width: 4,
  height: 3,
  blurhash: null,
  takenAt: new Date("2020-07-01T10:00:00Z"),
  city: null,
  caption: null,
  lat,
  lng: lat,
});

const people = [
  { id: "a", name: "Anna" },
  { id: "b", name: "Ben" },
];

describe("buildTimeline", () => {
  const years = buildTimeline({
    trips: [
      trip("new", "2021-03-01"),
      // Two on the same day keep the order they came in.
      trip("tie-1", "2020-07-01", { coverPhotoId: "p7" }),
      trip("tie-2", "2020-07-01", { createdBy: "me" }),
    ],
    tripPeople: [
      { tripId: "tie-1", personId: "b" },
      { tripId: "tie-1", personId: "gone" },
      { tripId: "tie-1", personId: "a" },
      { tripId: "elsewhere", personId: "a" },
    ],
    people,
    photos: [
      ...["p1", "p2", "p3", "p4", "p5", "p6"].map((id) => photo(id, "tie-1")),
      photo("p7", "tie-1", 9),
      photo("x", "elsewhere"),
    ],
    canManage: (t) => t.createdBy === "me",
  });
  const [first, second] = years;

  it("groups by year, newest first, keeping the order within a year", () => {
    expect(years.map((y) => y.year)).toEqual([2021, 2020]);
    expect(second.trips.map((t) => t.id)).toEqual(["tie-1", "tie-2"]);
  });

  it("tags only known people, in tag order", () => {
    expect(second.trips[0].people.map((p) => p.id)).toEqual(["b", "a"]);
  });

  it("counts every photo, previews five without their location, pins the cover", () => {
    const t = second.trips[0];
    expect(t.photoCount).toBe(7);
    expect(t.previewPhotos.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4", "p5"]);
    expect(t.previewPhotos[0]).not.toHaveProperty("lat");
    expect(t.previewPhotos[0]).not.toHaveProperty("tripId");
    expect(t.coverPhotoId).toBe("p7");
    expect([t.lat, t.lng]).toEqual([9, 9]);
  });

  it("handles a vacation without photos", () => {
    const t = first.trips[0];
    expect(t).toMatchObject({ photoCount: 0, previewPhotos: [], coverPhotoId: null, lat: 1, lng: 2, people: [] });
  });

  it("asks who may manage each vacation", () => {
    expect(second.trips.map((t) => t.canManage)).toEqual([false, true]);
  });
});
