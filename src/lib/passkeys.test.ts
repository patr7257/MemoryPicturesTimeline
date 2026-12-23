import { describe, expect, it } from "vitest";

import {
  ASK_AGAIN_MS,
  deviceHint,
  deviceName,
  formatAdded,
  isLastPasskey,
  parsePasskeyMemory,
  passkeyLabel,
  shouldOfferPasskey,
} from "./passkeys";

describe("passkeyLabel", () => {
  it("uses the name when present", () => {
    expect(passkeyLabel("Work laptop")).toBe("Work laptop");
    expect(passkeyLabel("  Phone  ")).toBe("Phone");
  });

  it("falls back for missing or blank names", () => {
    expect(passkeyLabel(undefined)).toBe("Unnamed passkey");
    expect(passkeyLabel(null)).toBe("Unnamed passkey");
    expect(passkeyLabel("   ")).toBe("Unnamed passkey");
  });
});

describe("formatAdded", () => {
  it("formats in a fixed locale and time zone", () => {
    // 23:30 UTC on 31 Dec is already 1 Jan in Copenhagen.
    expect(formatAdded(new Date("2026-12-31T23:30:00Z"))).toBe("1 Jan 2027");
    expect(formatAdded(new Date("2026-06-15T10:00:00Z"))).toBe("15 Jun 2026");
  });

  it("accepts ISO strings from the JSON client", () => {
    expect(formatAdded("2026-06-15T10:00:00.000Z")).toBe("15 Jun 2026");
  });

  it("returns an empty string for a missing or invalid date", () => {
    expect(formatAdded(undefined)).toBe("");
    expect(formatAdded("nope")).toBe("");
  });
});

describe("deviceHint", () => {
  it("says synced for multi-device backed-up passkeys", () => {
    expect(deviceHint("multiDevice", true)).toBe("Synced across your devices");
  });

  it("says this device only for single-device passkeys", () => {
    expect(deviceHint("singleDevice", false)).toBe("Stored on one device");
  });

  it("is quiet when the data says nothing useful", () => {
    expect(deviceHint(undefined, undefined)).toBe("");
    expect(deviceHint("multiDevice", false)).toBe("Can sync across devices");
  });
});

describe("isLastPasskey", () => {
  it("is true only when exactly one passkey remains", () => {
    expect(isLastPasskey(1)).toBe(true);
    expect(isLastPasskey(2)).toBe(false);
    expect(isLastPasskey(0)).toBe(false);
  });
});

describe("shouldOfferPasskey", () => {
  const NOW = Date.UTC(2027, 0, 5);
  it("offers on a device that has none", () => {
    expect(shouldOfferPasskey({}, false, NOW)).toBe(true);
    expect(shouldOfferPasskey({}, true, NOW)).toBe(true);
  });
  it("stays quiet where one was made or used", () => {
    expect(shouldOfferPasskey({ here: true }, true, NOW)).toBe(false);
  });
  it("offers again when the login has no passkeys left", () => {
    expect(shouldOfferPasskey({ here: true }, false, NOW)).toBe(true);
  });
  it("respects Not now until the time is up", () => {
    expect(shouldOfferPasskey({ askAfter: NOW + ASK_AGAIN_MS }, false, NOW)).toBe(false);
    expect(shouldOfferPasskey({ askAfter: NOW }, false, NOW)).toBe(true);
  });
});

describe("parsePasskeyMemory", () => {
  it("reads what was stored and ignores the rest", () => {
    expect(parsePasskeyMemory('{"here":true,"askAfter":5,"x":1}')).toEqual({ here: true, askAfter: 5 });
    for (const bad of [null, "", "nope", "null", "3", '{"here":"yes","askAfter":"soon"}']) expect(parsePasskeyMemory(bad)).toEqual({});
  });
});

describe("deviceName", () => {
  it("names the device", () => {
    expect(deviceName("Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)", 5)).toBe("iPhone");
    expect(deviceName("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("iPad");
    expect(deviceName("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBe("Mac");
    expect(deviceName("Mozilla/5.0 (Linux; Android 15; Pixel 9)", 5)).toBe("Android");
    expect(deviceName("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0)).toBe("Windows PC");
    expect(deviceName("", 0)).toBe("This device");
  });
});
