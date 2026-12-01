import { describe, expect, it } from "vitest";

import { parseUploadTarget, storedMeta } from "./upload-target";

describe("parseUploadTarget", () => {
  it("reads a vacation id", () => {
    expect(parseUploadTarget({ tripId: "t-1" })).toEqual({ kind: "trip", tripId: "t-1" });
  });
  it("sort later wins over a vacation id", () => {
    expect(parseUploadTarget({ tripId: "t-1", sortLater: true })).toEqual({ kind: "unsorted" });
  });
  it("refuses neither", () => {
    expect(parseUploadTarget({})).toBeNull();
    expect(parseUploadTarget({ tripId: "", sortLater: "yes" })).toBeNull();
  });
});

describe("storedMeta", () => {
  const meta = { takenAt: "2026-11-30T15:00:00", fileTime: "2026-11-30T14:00:00.000Z", lat: 55.6, lng: 12.5 };

  it("keeps date and GPS for a vacation upload", () => {
    const s = storedMeta({ kind: "trip", tripId: "t-1" }, meta);
    expect(s.takenAt?.getTime()).toBe(new Date("2026-11-30T15:00:00").getTime());
    expect(s.scannedAt).toBeNull();
    expect([s.lat, s.lng]).toEqual([55.6, 12.5]);
  });

  it("drops date and GPS of an album page, keeping the phone clock as scan time", () => {
    const s = storedMeta({ kind: "unsorted" }, meta);
    expect(s.takenAt).toBeNull();
    expect([s.lat, s.lng]).toEqual([null, null]);
    expect(s.scannedAt?.getTime()).toBe(new Date("2026-11-30T15:00:00").getTime());
  });

  it("falls back to the file time when the page has no EXIF date", () => {
    const s = storedMeta({ kind: "unsorted" }, { ...meta, takenAt: null });
    expect(s.scannedAt?.toISOString()).toBe("2026-11-30T14:00:00.000Z");
  });

  it("stores no time at all rather than a broken one", () => {
    expect(storedMeta({ kind: "unsorted" }, { takenAt: "nonsense", fileTime: null }).scannedAt).toBeNull();
    expect(storedMeta({ kind: "trip", tripId: "t" }, { takenAt: "nonsense" }).takenAt).toBeNull();
  });
});
