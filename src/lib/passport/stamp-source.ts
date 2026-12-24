// Where the queries get a country's stamp design and its part of the world. The
// rules take both as functions, so they are tested without the catalog.
import "server-only";

// @ts-ignore: the catalog arrives with the stamps branch; drop this line once merged.
import { stampDesign } from "./stamp-catalog";
// @ts-ignore: same.
import catalog from "./stamp-catalog.json";

import type { StampDesign } from "./types";

const regions = new Map((catalog as { key: string; region: string }[]).map((c) => [c.key, c.region]));

export const designOf = (countryKey: string): StampDesign => stampDesign(countryKey);
export const regionOf = (countryKey: string): string | null => regions.get(countryKey) ?? null;
