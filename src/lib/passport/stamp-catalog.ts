import "server-only";
import type { StampDesign } from "./types";
import catalog from "./stamp-catalog.json";
import shapes from "./stamp-shapes.json";

// Both files are written by scripts/gen-stamp-catalog.mjs. Server only: the
// browser gets the designs of one passport, never all silhouettes.

type Entry = (typeof catalog)[number];

const byKey = new Map<string, Entry>(catalog.map((entry) => [entry.key, entry]));
const paths: Partial<Record<string, string>> = shapes;

// A stamp for a country the catalog does not know: a plain ring, black ink.
const NEUTRAL: StampDesign = { code2: null, code3: null, frame: 0, ink: 6, motif: null, shape: null };

/** How a country's stamp looks. An unknown key fails a test, never a page. */
export function stampDesign(countryKey: string): StampDesign {
  const entry = byKey.get(countryKey);
  if (!entry) {
    if (process.env.NODE_ENV === "test") throw new Error(`no stamp for country key "${countryKey}"`);
    return NEUTRAL;
  }
  const { code2, code3, frame, ink, motif } = entry;
  return { code2, code3, frame, ink, motif, shape: paths[countryKey] ?? null };
}

/** The region of the world a country counts for, such as "Northern Europe". */
export function countryRegion(countryKey: string): string | null {
  return byKey.get(countryKey)?.region ?? null;
}
