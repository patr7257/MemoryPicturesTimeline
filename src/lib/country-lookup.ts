import "server-only";
import { distinctPoints, type Locate } from "./auto-visited";
import { resolveKey, toCountryShapes, type CountryShape } from "./point-in-country";

let cached: Promise<CountryShape[]> | null = null;

async function build(): Promise<CountryShape[]> {
  const [{ feature }, atlas] = await Promise.all([
    import("topojson-client"),
    import("world-atlas/countries-50m.json"),
  ]);
  const topology = ((atlas as { default?: unknown }).default ?? atlas) as {
    objects: { countries: Parameters<typeof feature>[1] };
  };
  const collection = feature(
    topology as unknown as Parameters<typeof feature>[0],
    topology.objects.countries,
  ) as unknown as { features: Parameters<typeof toCountryShapes>[0][number][] };
  return toCountryShapes(collection.features);
}

// Loaded once per process; a failed load is retried on the next call.
function loadShapes(): Promise<CountryShape[]> {
  if (!cached) {
    cached = build().catch((err) => {
      cached = null;
      throw err;
    });
  }
  return cached;
}

export async function countryKeyAt(lat: number, lng: number): Promise<string | null> {
  return resolveKey(await loadShapes(), lat, lng);
}

// Room for far more spots than a family has; the oldest go first.
const MAX_CACHED_POINTS = 20_000;

// Remembers the country of a rounded point (the same always gives the same
// one). A failed lookup is not kept.
export function cachedLocate(locate: Locate, max = MAX_CACHED_POINTS): (lat: number, lng: number) => Promise<string | null> {
  const known = new Map<string, Promise<string | null>>();
  return (lat, lng) => {
    const [p] = distinctPoints([{ lat, lng }]);
    const key = `${p.lat}|${p.lng}`;
    const hit = known.get(key);
    if (hit) return hit;
    const found = (async () => locate(p.lat, p.lng))();
    known.set(key, found);
    found.catch(() => known.delete(key));
    if (known.size > max) known.delete(known.keys().next().value!);
    return found;
  };
}

export const countryKeyNear = cachedLocate(countryKeyAt);
