// How the passport is laid out: which page holds which stamps, where they sit,
// what the year index says and which pages share a spread. Pure and tested.
import type { Stamp } from "@/lib/passport/types";

// One sheet of paper, in the units the booklet is drawn in.
export const PAGE_W = 342;
export const PAGE_H = 541;

export type BookPage =
  | { kind: "cover" }
  | { kind: "id" }
  | { kind: "stamps"; stamps: Stamp[]; perPage: number }
  | { kind: "empty" }
  | { kind: "sofar" };

const FEW = 6;
const MANY = 8;
// From this many stamps on, a page holds more of them.
const LONG_HISTORY = 48;

export function stampsPerPage(count: number): number {
  return count > LONG_HISTORY ? MANY : FEW;
}

export function buildPages(stamps: readonly Stamp[]): BookPage[] {
  const pages: BookPage[] = [{ kind: "cover" }, { kind: "id" }];
  if (stamps.length === 0) return [...pages, { kind: "empty" }];
  const perPage = stampsPerPage(stamps.length);
  for (let i = 0; i < stamps.length; i += perPage) {
    pages.push({ kind: "stamps", stamps: stamps.slice(i, i + perPage), perPage });
  }
  return [...pages, { kind: "sofar" }];
}

export function pageOfStamp(pages: readonly BookPage[], stampId: string): number {
  return pages.findIndex((p) => p.kind === "stamps" && p.stamps.some((s) => s.id === stampId));
}

export function stampYear(stamp: Stamp): string | null {
  if (stamp.date.kind === "day") return stamp.date.date.slice(0, 4);
  return stamp.date.kind === "year" ? String(stamp.date.year) : null;
}

// "1998 to 2005", "2011", or "No date" for a page of undated stamps.
export function yearSpan(stamps: readonly Stamp[]): string {
  const years = stamps.map(stampYear).filter((y) => y !== null);
  if (years.length === 0) return "No date";
  const first = years[0];
  const last = years[years.length - 1];
  return first === last ? first : `${first} to ${last}`;
}

export function pageTitle(page: BookPage, index: number): string {
  switch (page.kind) {
    case "cover":
      return "Cover";
    case "id":
      return "Identity page";
    case "stamps":
      return `Stamps, page ${index}, ${yearSpan(page.stamps)}`;
    case "empty":
      return "First page, still empty";
    case "sofar":
      return "So far";
  }
}

export type IndexEntry = { label: string; page: number };

// One entry per page, named by the year its first stamp is from. Pages that
// start in the same year share the entry of the first of them.
export function bookIndex(pages: readonly BookPage[]): IndexEntry[] {
  const entries: IndexEntry[] = [];
  pages.forEach((page, i) => {
    let label: string;
    if (page.kind === "stamps") label = stampYear(page.stamps[0]) ?? "No date";
    else label = { cover: "Cover", id: "ID", empty: "Stamps", sofar: "So far" }[page.kind];
    if (entries[entries.length - 1]?.label !== label) entries.push({ label, page: i });
  });
  return entries;
}

// The entry the given page belongs to.
export function currentEntry(entries: readonly IndexEntry[], page: number): number {
  let current = 0;
  entries.forEach((e, i) => {
    if (e.page <= page) current = i;
  });
  return current;
}

// A page to open from the address, kept inside this book.
export function parsePage(value: string | null, count: number): number {
  const n = value !== null && /^\d{1,4}$/.test(value) ? Number(value) : 0;
  return Math.min(n, count - 1);
}

// ---- Spreads -------------------------------------------------------------
// A phone shows one page: every page is a right hand page and the backs of the
// leaves are plain paper, so each step is the same turn of one leaf. A wide
// screen shows left and right pages.

export type Side = { page: number } | "inside" | "plain" | "end";
export type Spread = { left: Side | null; right: Side };

export function spreadOf(page: number, wide: boolean): number {
  if (!wide || page === 0) return page;
  return 1 + Math.floor(page / 2);
}

// The page a spread is known by: its left page, or its only one.
export function pageOfSpread(spread: number, wide: boolean): number {
  if (!wide || spread <= 1) return spread;
  return 2 * spread - 2;
}

export function buildSpreads(count: number, wide: boolean): Spread[] {
  if (!wide) {
    return Array.from({ length: count }, (_, i) => ({
      left: i === 0 ? null : i === 1 ? "inside" : "plain",
      right: { page: i },
    }));
  }
  const spreads: Spread[] = [{ left: null, right: { page: 0 } }];
  for (let left = 0; left < count; left += 2) {
    spreads.push({
      left: left === 0 ? "inside" : { page: left },
      right: left + 1 < count ? { page: left + 1 } : "end",
    });
  }
  return spreads;
}

// ---- Stamps on the page --------------------------------------------------

export type Slot = { x: number; y: number; size: number; tilt: number };

const GRID: Record<number, { size: number; cols: number[]; rows: number[]; stagger: number }> = {
  [FEW]: { size: 162, cols: [90, 251], rows: [122, 270, 418], stagger: 13 },
  [MANY]: { size: 136, cols: [84, 257], rows: [100, 214, 328, 442], stagger: 12 },
};

// The centre, size and tilt of a stamp. The order decides the place, the stamp's
// own number the small shift and tilt, so a stamp looks the same every time.
export function stampSlot(index: number, perPage: number, variant: number): Slot {
  const grid = GRID[perPage] ?? GRID[FEW];
  const v = Math.abs(Math.trunc(variant));
  const col = index % 2;
  const row = Math.floor(index / 2) % grid.rows.length;
  const lean = (col + row) % 2 ? 1 : -1;
  return {
    x: grid.cols[col] + (v % 13) - 6,
    y: grid.rows[row] + (Math.floor(v / 13) % 13) - 6 + (col ? grid.stagger : -grid.stagger / 2),
    size: grid.size,
    // Neighbours lean to different sides, never quite straight.
    tilt: lean * (3 + (Math.floor(v / 169) % 7)),
  };
}

// Long names get smaller letters instead of being cut off.
export function fitSize(text: string, max: number, min: number, fits: number): number {
  return Math.max(min, Math.min(max, Math.round((max * fits) / Math.max(1, text.length))));
}

const MRZ = 44;
// The two printed lines at the bottom of the identity page. Made up, for looks.
export function machineLines(name: string, passportNo: string, countries: number): [string, string] {
  const clean = (s: string) => s.toLocaleUpperCase("en-US").replace(/[^\p{L}\p{N}]+/gu, "<");
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1] : "";
  const rest = words.length > 1 ? words.slice(0, -1).join(" ") : name.trim();
  const pad = (s: string) => s.padEnd(MRZ, "<").slice(0, MRZ);
  return [
    pad(`P<VTL${last ? `${clean(last)}<<` : ""}${clean(rest)}`),
    pad(`${clean(passportNo).replaceAll("<", "")}<VTL<${countries}<COUNTRIES`),
  ];
}
