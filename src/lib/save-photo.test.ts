import { describe, expect, it } from "vitest";

import { photoFileName, savesThroughShareSheet, shareFailure } from "./save-photo";

describe("savesThroughShareSheet", () => {
  it("is for the iPhone app and an installed iPhone web app only", () => {
    expect(savesThroughShareSheet({ Capacitor: { isNativePlatform: () => true } }, {})).toBe(true);
    expect(savesThroughShareSheet({}, { standalone: true })).toBe(true);
    expect(savesThroughShareSheet({}, { standalone: false })).toBe(false);
    expect(savesThroughShareSheet({}, {})).toBe(false);
  });
});

describe("photoFileName", () => {
  it("uses the day on the photo's own clock and the stored type", () => {
    expect(photoFileName(new Date("2024-07-12T23:30:00Z"), "image/heic")).toBe("vacation-photo-2024-07-12.heic");
    expect(photoFileName(null, "")).toBe("vacation-photo.jpg");
  });
});

describe("shareFailure", () => {
  it("tells a cancelled sheet, a tap that ran out and a real failure apart", () => {
    expect(shareFailure({ name: "AbortError" })).toBe("cancelled");
    expect(shareFailure({ name: "NotAllowedError" })).toBe("retry");
    expect(shareFailure(new Error("x"))).toBe("failed");
    expect(shareFailure(null)).toBe("failed");
  });
});
