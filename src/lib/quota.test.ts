import { describe, expect, it } from "vitest";

import { GB, PLANS } from "./plans";
import {
  finalizeLimitStep,
  isFull,
  isOverLimit,
  photosFit,
  PHOTOS_FULL,
  STORAGE_FULL,
  UNSORTED_FULL,
  unsortedFits,
  uploadAllowed,
  vacationFits,
  VACATIONS_FULL,
} from "./quota";

describe("uploadAllowed", () => {
  it("allows when there are no facts (unplaced vacation or sort later)", () => {
    expect(uploadAllowed(null, 10 * GB)).toBe(true);
  });
  it("holds a founder family to the size of max", () => {
    const max = PLANS.max.storageBytes as number;
    expect(uploadAllowed({ planId: "founder", usedBytes: max - 5 }, 5)).toBe(true);
    expect(uploadAllowed({ planId: "founder", usedBytes: max - 5 }, 6)).toBe(false);
  });
  it("refuses free at the limit minus 1 byte plus 2 bytes", () => {
    expect(uploadAllowed({ planId: "free", usedBytes: 2 * GB - 1 }, 2)).toBe(false);
  });
  it("allows free when the upload lands exactly on the limit", () => {
    expect(uploadAllowed({ planId: "free", usedBytes: 2 * GB - 5 }, 5)).toBe(true);
  });
  it("reads an unknown plan id as free", () => {
    expect(uploadAllowed({ planId: "nonsense", usedBytes: 2 * GB }, 1)).toBe(false);
  });
});

describe("isOverLimit", () => {
  it("is true one byte past the free limit and false at it", () => {
    expect(isOverLimit("free", 2 * GB + 1)).toBe(true);
    expect(isOverLimit("free", 2 * GB)).toBe(false);
  });
  it("treats founder like max", () => {
    const max = PLANS.max.storageBytes as number;
    expect(isOverLimit("founder", max)).toBe(false);
    expect(isOverLimit("founder", max + 1)).toBe(true);
  });
});

describe("isFull", () => {
  it("is false one byte under the limit, true at it and above it", () => {
    expect(isFull("free", 2 * GB - 1)).toBe(false);
    expect(isFull("free", 2 * GB)).toBe(true);
    expect(isFull("free", 2 * GB + 1)).toBe(true);
  });
  it("treats founder like max", () => {
    const max = PLANS.max.storageBytes as number;
    expect(isFull("founder", max - 1)).toBe(false);
    expect(isFull("founder", max)).toBe(true);
  });
});

describe("finalizeLimitStep", () => {
  it("continues when the upload is allowed", () => {
    expect(finalizeLimitStep({ allowed: true, rowExists: false })).toBe("continue");
  });
  it("returns the existing row when a concurrent request stored the photo", () => {
    expect(finalizeLimitStep({ allowed: false, rowExists: true })).toBe("return-existing");
  });
  it("refuses only when no row exists", () => {
    expect(finalizeLimitStep({ allowed: false, rowExists: false })).toBe("refuse");
  });
});

describe("STORAGE_FULL", () => {
  it("has no em or en dash", () => {
    expect(STORAGE_FULL).not.toContain(String.fromCharCode(8211));
    expect(STORAGE_FULL).not.toContain(String.fromCharCode(8212));
  });
});

describe("the counted limits", () => {
  it("takes the last vacation each plan holds, and none at or above the limit", () => {
    for (const { id, maxVacations } of Object.values(PLANS)) {
      expect(vacationFits(id, maxVacations - 1), id).toBe(true);
      expect(vacationFits(id, maxVacations), id).toBe(false);
      expect(vacationFits(id, maxVacations + 1), id).toBe(false);
    }
  });
  it("takes the 5th photo and refuses the 6th, also several at once", () => {
    expect(photosFit("free", 4)).toBe(true);
    expect(photosFit("free", 5)).toBe(false);
    expect(photosFit("free", 2, 3)).toBe(true);
    expect(photosFit("free", 2, 4)).toBe(false);
    expect(photosFit("founder", 9999, 500)).toBe(true);
  });
  it("caps waiting photos only for someone in nothing but free families", () => {
    expect(unsortedFits(["free"], 24)).toBe(true);
    expect(unsortedFits(["free"], 25)).toBe(false);
    expect(unsortedFits(["free", "founder"], 5000)).toBe(true);
    expect(unsortedFits([], 5000)).toBe(true);
  });
  // These texts show in the iPhone app too (App Store guideline 3.1.3(f)).
  it("never points to a purchase", () => {
    for (const t of [STORAGE_FULL, VACATIONS_FULL, PHOTOS_FULL, UNSORTED_FULL]) {
      expect(t.toLowerCase()).not.toMatch(/upgrade|bigger|buy|subscri|price|\bkr\b/);
    }
  });
});
