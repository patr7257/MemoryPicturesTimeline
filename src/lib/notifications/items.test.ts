import { describe, expect, it } from "vitest";

import { NOTIFICATION_TYPE_KEYS } from "../push/registry";
import { activityKey, buildItems, type NotificationFacts, type NotificationRow } from "./items";

const DAY = "2026-12-24";
const row = (over: Partial<NotificationRow>): NotificationRow => ({
  key: "k",
  type: "trip_created",
  tripId: "t1",
  familyId: null,
  actorId: "mom",
  data: {},
  createdAt: new Date("2026-12-24T10:00:00.000Z"),
  readAt: null,
  ...over,
});
const did = activityKey("t1", "mom", DAY);
const facts = (over: Partial<NotificationFacts> = {}): NotificationFacts => ({
  trips: new Map([["t1", { title: "Skagen", startDate: "2019-12-24" }]]),
  families: new Map([["f1", { label: "the Holm family", people: new Map([["p1", "Alma"], ["p2", "Bo"]]) }]]),
  userNames: new Map([["mom", "Maja"]]),
  photos: new Map([[did, 10]]),
  notes: new Map([[did, { count: 1, photoId: "ph1", body: "Cold water" }]]),
  ...over,
});
const NOTHING: NotificationFacts = { trips: new Map(), families: new Map(), userNames: new Map(), photos: new Map(), notes: new Map() };

const ROWS: Record<string, NotificationRow> = {
  photos_added: row({ type: "photos_added", data: { day: DAY } }),
  trip_created: row({}),
  trip_shared: row({ type: "trip_shared" }),
  note_added: row({ type: "note_added", data: { day: DAY } }),
  on_this_day: row({ type: "on_this_day", actorId: null, data: { day: DAY } }),
  family_joined: row({ type: "family_joined", tripId: null, familyId: "f1", data: { personIds: ["p1", "p2"] } }),
  passport: row({ type: "passport", tripId: null, actorId: null, data: { countryKey: "392" } }),
};
const one = (r: NotificationRow, f = facts()) => buildItems([r], f)[0];

describe("buildItems", () => {
  it("has words and an address for every type", () => {
    for (const type of NOTIFICATION_TYPE_KEYS) {
      const item = one(ROWS[type]);
      expect(item, type).toMatchObject({ type, read: false, at: Date.UTC(2026, 11, 24, 10) });
      expect(item.title && item.text, type).toBeTruthy();
      expect(item.href, type).toMatch(/^\/[a-z]/);
    }
  });

  it("ten photos are one line", () => {
    expect(one(ROWS.photos_added)).toMatchObject({ text: "Maja added 10 photos to Skagen", href: "/trips/t1" });
  });

  it("quotes a single note and opens its photo; several are counted", () => {
    expect(one(ROWS.note_added)).toMatchObject({ text: 'Maja wrote a note on Skagen: "Cold water"', href: "/trips/t1?photo=ph1" });
    const three = facts({ notes: new Map([[did, { count: 3, photoId: null, body: "Cold water" }]]) });
    expect(one(ROWS.note_added, three)).toMatchObject({ text: "Maja wrote 3 notes on Skagen", href: "/trips/t1" });
  });

  it("writes the other types", () => {
    expect(one(ROWS.on_this_day).text).toBe("7 years ago: Skagen");
    expect(one(ROWS.family_joined).text).toBe("Alma and Bo joined the Holm family");
    expect(one(ROWS.passport).text).toBe("Japan is in your passport now");
    expect(one(row({ type: "passport", data: { level: 6 } })).text).toBe("You reached rank 6: Voyager");
    expect(one(row({ type: "trip_shared", data: { tagged: true } })).title).toBe("You were tagged");
  });

  it("shows nothing at all about something the viewer may not see any more", () => {
    const about = Object.values(ROWS).filter((r) => r.type !== "passport");
    expect(buildItems(about, NOTHING)).toEqual([]);
    // The vacation is hidden although photos and notes were counted.
    expect(buildItems(about.filter((r) => r.tripId), facts({ trips: new Map() }))).toEqual([]);
  });

  it("drops what is gone: the photos, the note, the person, the date", () => {
    expect(one(ROWS.photos_added, facts({ photos: new Map() }))).toBeUndefined();
    expect(one(ROWS.note_added, facts({ notes: new Map() }))).toBeUndefined();
    expect(one(ROWS.on_this_day, facts({ trips: new Map([["t1", { title: "Skagen", startDate: "2019-12-23" }]]) }))).toBeUndefined();
    const onlyBo = new Map([["f1", { label: "the Holm family", people: new Map([["p2", "Bo"]]) }]]);
    expect(one(ROWS.family_joined, facts({ families: onlyBo })).text).toBe("Bo joined the Holm family");
  });

  it("lists neither a remembered rank nor an unknown type", () => {
    expect(one(row({ type: "passport", data: { level: 6, silent: true } }))).toBeUndefined();
    expect(one(row({ type: "later" }))).toBeUndefined();
  });
});
