import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("../passport/stamps/wear.webp", () => ({ default: { src: "/wear.webp" } }));
vi.mock("../passport/passport.module.css", () => ({ default: {} }));
// Both use the @/ alias, which vitest does not know.
vi.mock("../subscriptions/PlanArt", () => ({ Scene: ({ id }: { id: string }) => `[drawing ${id}]` }));
// Pretends every photo file is built: the example leaves out the notes of the others.
vi.mock("../../lib/demo/photos.json", () => ({
  default: new Proxy({}, { has: () => true, get: () => ({ width: 4, height: 3, blurhash: "" }) }),
}));
vi.mock("../demo/AccountNeededSheet", () => ({ SignUpButton: () => "[sign up]", useInAppShell: () => false }));

import { DEMO_NOTES, DEMO_PEOPLE, DEMO_PHOTO_ENTRIES, DEMO_TRIPS } from "../../lib/demo/data";
import { rankProgress } from "../../lib/passport/ranks";
import { stampDesign } from "../../lib/passport/stamp-catalog";
import { RankEmblem } from "../passport/RankEmblem";
import { LAST_PRINTS, ON_THE_GLOBE, POSTCARD, SLIDES, TIMELINE, type WalkPhoto } from "./demo-photo-ids";
import * as samples from "./stamp-samples";
import { stepsFor } from "./steps";
import { Actions, Progress, Walkthrough } from "./Walkthrough";

const nothing = () => {};
const actions = (over: Partial<ComponentProps<typeof Actions>>) =>
  renderToStaticMarkup(
    createElement(Actions, { first: false, last: false, member: false, dark: false, onMove: nothing, onClose: nothing, onFollow: nothing, ...over }),
  );

describe("steps", () => {
  it("has at most seven, cream and dark in turn", () => {
    for (const steps of [stepsFor(false), stepsFor(true)]) {
      expect(steps.length).toBeLessThanOrEqual(7);
      steps.forEach((step, i) => expect(step.dark, step.title).toBe(i % 2 === 1));
      expect(new Set(steps.map((s) => s.title)).size).toBe(steps.length);
    }
  });

  it("loads ahead exactly the photos a picture shows", () => {
    for (const { title, Picture, photos } of [...stepsFor(false), ...stepsFor(true)]) {
      const html = Picture ? renderToStaticMarkup(createElement(Picture)) : "";
      const shown = [...html.matchAll(/<img[^>]* src="([^"]+)"/g)].map((m) => m[1]);
      expect(new Set(photos), title).toEqual(new Set(shown));
    }
  });

  it("draws every picture without a broken number or a request for a private photo", () => {
    for (const { title, Picture } of [...stepsFor(false), ...stepsFor(true)]) {
      if (!Picture) continue;
      const html = renderToStaticMarkup(createElement(Picture));
      expect(html, title).not.toMatch(/NaN|undefined|Infinity|\/api\/img/);
      expect(html, title).not.toBe("");
    }
  });

  it("shows the emblem the passport gives that rank", () => {
    const { Picture } = stepsFor(false).find((s) => s.small === "Ranks")!;
    const emblem = renderToStaticMarkup(createElement(RankEmblem, { level: rankProgress(3640).rank.level, className: "size-full" }));
    expect(renderToStaticMarkup(createElement(Picture!))).toContain(emblem);
  });

  it("uses the stamps as the passport draws them", () => {
    for (const { stamp, design } of Object.values(samples)) expect(design, stamp.countryName).toEqual(stampDesign(stamp.countryKey));
  });
});

describe("the example family in the pictures", () => {
  const entryOf = ({ id }: WalkPhoto) => {
    const entry = DEMO_PHOTO_ENTRIES.find((p) => p.id === id);
    if (!entry) throw new Error(`no photo ${id} in the example`);
    return entry;
  };
  const tripOf = (photo: WalkPhoto) => DEMO_TRIPS.find((t) => t.id === entryOf(photo).tripId)!;
  const placeOf = (trip: { locationName: string }) => trip.locationName.split(",")[0];

  it("names the place of every photo as its vacation does", () => {
    const photos = [...TIMELINE, ON_THE_GLOBE, ...SLIDES, { photo: POSTCARD.photo }, { photo: POSTCARD.under }, ...LAST_PRINTS.map((photo) => ({ photo }))];
    for (const { photo } of photos) {
      const trip = tripOf(photo);
      expect(placeOf(trip) === photo.place || trip.title.includes(photo.place), `${photo.id} at ${photo.place}`).toBe(true);
    }
  });

  it("puts the photos under their year, newest first", () => {
    for (const { photo, year } of [...TIMELINE, ON_THE_GLOBE]) expect(tripOf(photo).startDate.slice(0, 4), photo.id).toBe(year);
    const dates = TIMELINE.map(({ photo }) => tripOf(photo).startDate);
    expect(dates).toEqual([...dates].sort().reverse());
    // The two years drawn: the first photo's, and one for the other two.
    expect(TIMELINE[1].year).toBe(TIMELINE[2].year);
  });

  it("writes on the postcard what was written on that photo", () => {
    const entry = entryOf(POSTCARD.photo);
    const note = DEMO_NOTES.find((n) => n.photoId === entry.id && n.body === POSTCARD.note);
    expect(DEMO_PEOPLE.find((p) => p.id === note?.authorId)?.name).toBe(POSTCARD.writer);
    const day = entry.takenAt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    expect(POSTCARD.address).toEqual([entry.city, entry.country, day]);
    expect(entryOf(POSTCARD.under).tripId).toBe(entry.tripId);
  });

  it("shows the slides with their own captions", () => {
    for (const { photo, caption } of SLIDES) expect(entryOf(photo).caption, photo.id).toBe(caption);
  });

  it("stamps the passport with vacations the family made", () => {
    for (const { stamp } of Object.values(samples)) {
      const trip = DEMO_TRIPS.find((t) => t.countryKey === stamp.countryKey && placeOf(t) === stamp.place);
      expect(stamp.date, stamp.countryName).toEqual({ kind: "day", date: trip?.startDate });
    }
  });
});

describe("Walkthrough", () => {
  it("starts at the first step with Skip and Next and no Back", () => {
    const html = renderToStaticMarkup(createElement(Walkthrough, { page: true, onClose: nothing, onFollow: nothing }));
    expect(html).toContain("Step 1 of 7. ");
    expect(html).toMatch(/<h1[^>]*>A trip down memory lane<\/h1>/);
    expect(html).toContain(">Skip<");
    expect(html).toContain(">Next<");
    expect(html).not.toContain('aria-label="Back"');
  });

  it("goes back and on in the middle", () => {
    const html = actions({});
    expect(html).toContain('aria-label="Back"');
    expect(html).toContain(">Next<");
  });

  it("ends a visitor's tour with the example, sign-up and login", () => {
    const html = actions({ last: true });
    expect(html).toMatch(/href="\/demo\/timeline"[^>]*>Demo tour</);
    expect(html).toContain("[sign up]");
    // Back stands in the row of dots here, not among the choices.
    expect(html).not.toContain('aria-label="Back"');
    expect(html).toContain("Already have an account?");
    expect(html).toContain('href="/?login=1"');
    expect(html).not.toContain(">Next<");
    expect(actions({ last: true, onLogin: nothing })).toMatch(/<button[^>]*>Log in here</);
  });

  it("keeps Back in the row of dots only where it is asked for", () => {
    const row = { at: 6, count: 7, dark: false };
    expect(renderToStaticMarkup(createElement(Progress, { ...row, onBack: nothing }))).toContain('aria-label="Back"');
    expect(renderToStaticMarkup(createElement(Progress, row))).not.toContain("<button");
  });

  it("ends a member's replay with Done alone", () => {
    const html = actions({ last: true, member: true });
    expect(html).toContain(">Done<");
    expect(html).not.toMatch(/Demo tour|sign up|Log in/);
  });
});
