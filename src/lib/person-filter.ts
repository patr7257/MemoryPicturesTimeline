// The people filter lives in the URL: ?person=<id>&person=<id>&match=all. With
// several people a vacation matches when ANY of them was there, or with
// `match=all` only when ALL of them were. `pick=none` means the viewer switched
// everyone off explicitly; a bare URL means no filter. Which family's people are
// listed is not in the URL: that is the active family (src/lib/active-family.ts).

export const MAX_PEOPLE_FILTER = 12;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Match = "any" | "all";
export type PersonParam = string | string[] | undefined;

// Next searchParams give string | string[] | undefined for a repeated param.
// Keeps only uuid-shaped values, lower-cased, deduped in first-seen order,
// capped at MAX_PEOPLE_FILTER.
export function parsePersonParam(raw: PersonParam): string[] {
  const list = raw === undefined ? [] : Array.isArray(raw) ? raw : [raw];
  const out: string[] = [];
  for (const value of list) {
    if (typeof value !== "string") continue;
    const id = value.trim().toLowerCase();
    if (!UUID.test(id) || out.includes(id)) continue;
    out.push(id);
    if (out.length >= MAX_PEOPLE_FILTER) break;
  }
  return out;
}

export function parseMatch(raw: PersonParam | null): Match {
  return (Array.isArray(raw) ? raw[0] : raw) === "all" ? "all" : "any";
}

// Adds the id when absent, removes it when present. Never exceeds the cap
// (adding past the cap is a no-op) and never mutates the input.
export function togglePerson(selected: readonly string[], id: string): string[] {
  const key = id.toLowerCase();
  if (selected.includes(key)) return selected.filter((x) => x !== key);
  if (selected.length >= MAX_PEOPLE_FILTER) return [...selected];
  return [...selected, key];
}

// Does a vacation tagged with `tagged` match the selection? Empty = no filter.
export function matchesPeople(selected: readonly string[], tagged: readonly string[], match: Match = "any"): boolean {
  if (selected.length === 0) return true;
  const on = (id: string) => tagged.includes(id);
  return match === "all" ? selected.every(on) : selected.some(on);
}

export type FilterPerson = { id: string; name: string };
export type FilterSelection = { personIds: string[]; match: Match };
export type ResolvedFilter = {
  // Who can be picked.
  people: FilterPerson[];
  selection: FilterSelection;
  // The people to filter by; null = no filter.
  effective: string[] | null;
};

// What the URL asked for, limited to the people who can be picked: an id the
// viewer may not see, or from another family than the active one, is absent.
export function resolveFilter(input: { selection: FilterSelection; people: readonly FilterPerson[] }): ResolvedFilter {
  const known = new Set(input.people.map((p) => p.id));
  const personIds = input.selection.personIds.filter((id) => known.has(id));
  return {
    people: input.people.map(({ id, name }) => ({ id, name })),
    selection: { personIds, match: input.selection.match },
    effective: personIds.length > 0 ? personIds : null,
  };
}

// For someone who may look at one map at a time: themselves when picked, else the
// first.
export function onlyOne(selection: FilterSelection, ownId: string | null): FilterSelection {
  const { personIds } = selection;
  return { ...selection, personIds: ownId !== null && personIds.includes(ownId) ? [ownId] : personIds.slice(0, 1) };
}

export type FilterParams = { person?: PersonParam; match?: PersonParam; pick?: string | string[] };

export function parseFilterParams(p: FilterParams): { selection: FilterSelection; bare: boolean } {
  return {
    selection: { personIds: parsePersonParam(p.person), match: parseMatch(p.match) },
    bare: p.person === undefined && p.pick === undefined,
  };
}

// `match` says nothing with fewer than two people, so it is left out then.
export function filterQuery(
  selection: FilterSelection,
  opts?: { emptyAs?: "bare" | "none" },
): { person?: string[]; match?: "all"; pick?: "none" } {
  if (selection.personIds.length === 0) return opts?.emptyAs === "none" ? { pick: "none" } : {};
  return {
    person: [...selection.personIds],
    ...(selection.match === "all" && selection.personIds.length > 1 ? { match: "all" as const } : {}),
  };
}

// "Everyone", "Birgit", "Birgit and Gregers", "Birgit and 3 more".
export function selectionLabel(names: readonly string[], none: string): string {
  if (names.length === 0) return none;
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  return `${names[0]} and ${names.length - 1} more`;
}
