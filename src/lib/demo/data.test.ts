import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";
import { describe, expect, it } from "vitest";

import catalog from "../country-catalog.json";
import { isDemoId } from "./ids";
import {
  DEMO_COUNTRY_MARKS,
  DEMO_NOTES,
  DEMO_PEOPLE,
  DEMO_PHOTOS,
  DEMO_PHOTO_ENTRIES,
  DEMO_TRIPS,
} from "./data";
import photoFiles from "./photos.json";

const DIR = fileURLToPath(new URL("../../../public/demo-photos", import.meta.url));
const ALLOWED = /^(CC0|Public domain|Unsplash|CC BY [234]\.0|AI-made \(ElevenLabs\))$/;
const AI = "AI-made (ElevenLabs)";

const unique = (ids: string[]) => new Set(ids).size === ids.length;
const peopleIds = new Set(DEMO_PEOPLE.map((person) => person.id));
const photoIds = new Set(DEMO_PHOTOS.map((photo) => photo.id));
const countries = new Set(JSON.stringify(catalog).match(/"\d{3}"/g)?.map((key) => key.slice(1, -1)));

describe("the example family", () => {
  it("has unique demo ids", () => {
    for (const list of [DEMO_PEOPLE, DEMO_TRIPS, DEMO_PHOTO_ENTRIES, DEMO_NOTES]) {
      const ids = list.map((item) => item.id);
      expect(unique(ids)).toBe(true);
      expect(ids.every(isDemoId)).toBe(true);
    }
  });

  it("has valid vacations", () => {
    for (const trip of DEMO_TRIPS) {
      expect(Date.parse(`${trip.endDate}T00:00:00Z`)).toBeGreaterThanOrEqual(
        Date.parse(`${trip.startDate}T00:00:00Z`),
      );
      expect(trip.personIds.length).toBeGreaterThan(0);
      expect(trip.personIds.every((id) => peopleIds.has(id))).toBe(true);
      expect(countries.has(trip.countryKey)).toBe(true);
      expect(DEMO_PHOTOS.find((photo) => photo.id === trip.coverPhotoId)?.tripId).toBe(trip.id);
    }
    expect(new Set(DEMO_TRIPS.map((trip) => trip.countryKey)).size).toBeGreaterThanOrEqual(15);
    for (const mark of DEMO_COUNTRY_MARKS) {
      expect(peopleIds.has(mark.personId)).toBe(true);
      expect(countries.has(mark.countryKey)).toBe(true);
    }
  });

  it("takes every photo during its vacation, and every note sits on something that exists", () => {
    for (const photo of DEMO_PHOTO_ENTRIES) {
      const trip = DEMO_TRIPS.find((entry) => entry.id === photo.tripId);
      const day = photo.takenAt.toISOString().slice(0, 10);
      expect(trip && day >= trip.startDate && day <= trip.endDate, photo.id).toBe(true);
    }
    for (const note of DEMO_NOTES) {
      expect(peopleIds.has(note.authorId)).toBe(true);
      expect(DEMO_TRIPS.some((trip) => trip.id === note.tripId)).toBe(true);
      if (note.photoId) expect(photoIds.has(note.photoId)).toBe(true);
    }
  });
});

describe("the example photos", () => {
  it("has both sizes of every photo and no other file, within the size limit", () => {
    const expected = DEMO_PHOTOS.flatMap((photo) => [`${photo.id}-400.webp`, `${photo.id}-1200.webp`]);
    expect(readdirSync(DIR).sort()).toEqual(expected.sort());
    expect(Object.keys(photoFiles).sort()).toEqual([...photoIds].sort());
    const bytes = expected.reduce((sum, name) => sum + statSync(path.join(DIR, name)).size, 0);
    expect(bytes).toBeLessThanOrEqual(25 * 1024 * 1024);
  });

  it("carries no camera metadata", async () => {
    for (const name of readdirSync(DIR)) {
      const meta = await sharp(path.join(DIR, name)).metadata();
      expect(Boolean(meta.exif || meta.xmp || meta.iptc), name).toBe(false);
    }
  }, 60_000);

  it("credits every photo and allows only free licences", () => {
    expect(existsSync(DIR)).toBe(true);
    for (const [id, file] of Object.entries(photoFiles)) {
      expect(file.licence, id).toMatch(ALLOWED);
      expect(file.title, id).not.toBe("");
      expect(file.author, id).not.toBe("");
      expect(file.blurhash, id).not.toBe("");
      expect(file.width * file.height, id).toBeGreaterThan(0);
      if (file.licence !== AI) {
        expect(file.sourceUrl, id).toMatch(/^https:\/\//);
        // A public domain work may have no licence page of its own: its source page says it.
        if (file.licence === "Public domain" && file.licenceUrl === file.sourceUrl) continue;
        expect(file.licenceUrl, id).toMatch(/^https?:\/\/creativecommons\.org\//);
      }
    }
  });
});
