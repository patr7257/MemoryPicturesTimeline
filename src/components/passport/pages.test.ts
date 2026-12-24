import { describe, expect, it } from "vitest";

import { fixtureStamps } from "./fixture";
import {
  bookIndex,
  buildPages,
  buildSpreads,
  currentEntry,
  fitSize,
  machineLines,
  PAGE_H,
  PAGE_W,
  pageOfSpread,
  pageOfStamp,
  parsePage,
  spreadOf,
  stampSlot,
  yearSpan,
} from "./pages";

const stampPages = (count: number) => buildPages(fixtureStamps(count)).filter((p) => p.kind === "stamps");

describe("buildPages", () => {
  it("gives an empty passport a first page and no statistics", () => {
    expect(buildPages([]).map((p) => p.kind)).toEqual(["cover", "id", "empty"]);
  });

  it("puts six stamps on a page and more in a long history", () => {
    expect(stampPages(6)).toHaveLength(1);
    expect(stampPages(20).map((p) => p.stamps.length)).toEqual([6, 6, 6, 2]);
    expect(stampPages(90).map((p) => p.stamps.length)).toEqual([...Array(11).fill(8), 2]);
  });

  it("keeps every stamp, in order", () => {
    const stamps = fixtureStamps(90);
    expect(stampPages(90).flatMap((p) => p.stamps)).toEqual(stamps);
  });

  it("ends with the statistics", () => {
    expect(buildPages(fixtureStamps(20)).at(-1)?.kind).toBe("sofar");
  });

  it("finds the page of a stamp", () => {
    const stamps = fixtureStamps(20);
    expect(pageOfStamp(buildPages(stamps), stamps[7].id)).toBe(3);
    expect(pageOfStamp(buildPages(stamps), "unknown")).toBe(-1);
  });
});

describe("the year index", () => {
  it("names a page by its first stamp and merges pages of one year", () => {
    const [first] = fixtureStamps(1);
    const same = Array.from({ length: 13 }, (_, i) => ({ ...first, id: `s${i}` }));
    expect(bookIndex(buildPages(same))).toEqual([
      { label: "Cover", page: 0 },
      { label: "ID", page: 1 },
      { label: "1998", page: 2 },
      { label: "So far", page: 5 },
    ]);
  });

  it("marks the entry a page belongs to", () => {
    const entries = [
      { label: "Cover", page: 0 },
      { label: "1998", page: 2 },
      { label: "2004", page: 5 },
    ];
    expect([0, 1, 2, 4, 5, 9].map((p) => currentEntry(entries, p))).toEqual([0, 0, 1, 1, 2, 2]);
  });

  it("handles stamps without a date", () => {
    const undated = fixtureStamps(2).map((s) => ({ ...s, date: { kind: "none" as const } }));
    expect(yearSpan(undated)).toBe("No date");
    expect(bookIndex(buildPages(undated))[2].label).toBe("No date");
    expect(yearSpan(fixtureStamps(6))).toBe("1998 to 2021");
  });
});

describe("spreads", () => {
  it("shows one page at a time on a phone", () => {
    expect(buildSpreads(4, false)).toEqual([
      { left: null, right: { page: 0 } },
      { left: "inside", right: { page: 1 } },
      { left: "plain", right: { page: 2 } },
      { left: "plain", right: { page: 3 } },
    ]);
  });

  it("shows left and right pages on a wide screen", () => {
    expect(buildSpreads(5, true)).toEqual([
      { left: null, right: { page: 0 } },
      { left: "inside", right: { page: 1 } },
      { left: { page: 2 }, right: { page: 3 } },
      { left: { page: 4 }, right: "end" },
    ]);
  });

  it.each([3, 4, 5, 16, 17])("finds every one of %i pages on its spread", (count) => {
    for (const wide of [false, true]) {
      const spreads = buildSpreads(count, wide);
      for (let page = 0; page < count; page++) {
        const { left, right } = spreads[spreadOf(page, wide)];
        expect([left, right]).toContainEqual({ page });
      }
      spreads.forEach((_, i) => expect(spreadOf(pageOfSpread(i, wide), wide)).toBe(i));
    }
  });

  it("reads a page from the address and stays inside the book", () => {
    expect([null, "", "3", "99", "-1", "2.5", "x"].map((v) => parsePage(v, 6))).toEqual([0, 0, 3, 5, 0, 0, 0]);
  });
});

describe("stampSlot", () => {
  it("keeps every stamp on the paper, whatever its number", () => {
    for (const perPage of [6, 8]) {
      for (let i = 0; i < perPage; i++) {
        for (let v = 0; v < 13 * 13 * 7; v++) {
          const s = stampSlot(i, perPage, v * 7919);
          const half = s.size / 2;
          expect(s.x - half).toBeGreaterThanOrEqual(0);
          expect(s.x + half).toBeLessThanOrEqual(PAGE_W);
          expect(s.y - half).toBeGreaterThanOrEqual(20);
          expect(s.y + half).toBeLessThanOrEqual(PAGE_H);
        }
      }
    }
  });

  it("is the same every time and tilts neighbours to different sides", () => {
    expect(stampSlot(3, 6, 12345)).toEqual(stampSlot(3, 6, 12345));
    expect(Math.sign(stampSlot(0, 6, 5).tilt)).toBe(-Math.sign(stampSlot(1, 6, 5).tilt));
    expect(stampSlot(0, 6, 5).tilt).not.toBe(0);
  });
});

describe("the identity page", () => {
  it("prints two lines of 44 signs and keeps the Danish letters", () => {
    const lines = machineLines("Søren Kjærgård-Østergaard", "VT 0427 1998", 18);
    expect(lines.map((l) => l.length)).toEqual([44, 44]);
    expect(lines[0]).toBe("P<VTLKJÆRGÅRD<ØSTERGAARD<<SØREN".padEnd(44, "<"));
    expect(lines[1].startsWith("VT04271998<VTL<18<COUNTRIES<")).toBe(true);
    expect(machineLines("Freja", "VT 1", 0)[0].startsWith("P<VTLFREJA<<")).toBe(true);
  });

  it("makes long names smaller, within limits", () => {
    expect(fitSize("Maja", 42, 17, 13)).toBe(42);
    expect(fitSize("Søren Kjærgård-Østergaard", 42, 17, 13)).toBe(22);
    expect(fitSize("x".repeat(200), 42, 17, 13)).toBe(17);
  });
});
