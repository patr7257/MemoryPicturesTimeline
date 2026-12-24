// Decisions for tagging and sharing a vacation, in the order the actions must
// take them. Pure: the actions load the facts and apply the result, so every
// refusal path is unit tested here. The rules themselves live in
// access-policy.ts; this file only sequences them and picks the messages.
import {
  canShareTrip,
  canShareWith,
  isUuid,
  planShareChange,
  refusedTags,
  type PersonFacts,
  type Viewer,
} from "./access-policy";
import { familyLabel } from "./family-label";

export const TRIP_NOT_FOUND = "This vacation was not found.";
export const CANNOT_SHARE = "You cannot share this vacation.";
export const SHARE_OUTSIDE = "You can only share with people in this vacation's family.";
export const TAG_OUTSIDE = "You can only tag people in your families.";
export const NEEDS_SOMEONE = "A vacation needs at least one person.";

// A vacation always has at least one person tagged: true when this tag list
// would leave it with nobody.
export function needsSomeone(personIds: readonly string[]): boolean {
  return personIds.length === 0;
}

// trip_people rows grouped per vacation, for tripsOnlyTagging.
export function tagsByTrip(
  rows: readonly { tripId: string; personId: string }[],
): { tripId: string; personIds: string[] }[] {
  const out = new Map<string, string[]>();
  for (const r of rows) {
    const ids = out.get(r.tripId);
    if (ids) ids.push(r.personId);
    else out.set(r.tripId, [r.personId]);
  }
  return Array.from(out, ([tripId, personIds]) => ({ tripId, personIds }));
}

// The vacations that would be left with nobody tagged once `personId` is
// gone: those whose only tagged person (duplicates ignored) is that person.
export function tripsOnlyTagging(
  personId: string,
  tagsByTrip: readonly { tripId: string; personIds: readonly string[] }[],
): string[] {
  return tagsByTrip
    .filter((t) => {
      const ids = new Set(t.personIds);
      return ids.size === 1 && ids.has(personId);
    })
    .map((t) => t.tripId);
}

// The line in the "remove person" confirm about what goes with them: the
// vacations only they were on (tripsOnlyTagging) and those vacations' photos.
export function soleTripsNote(name: string, tripCount: number, photoCount: number): string {
  if (tripCount <= 0) return "";
  const one = tripCount === 1;
  const trips = `${tripCount} vacation${one ? "" : "s"} where ${name} is the only person`;
  if (photoCount <= 0) return `This also deletes ${trips}.`;
  const photos = `${photoCount} photo${photoCount === 1 ? "" : "s"}`;
  return `This also deletes ${trips}, with ${one ? "its" : "their"} ${photos}.`;
}

type Refusal = { ok: false; error: string };

// Ids from the client: deduplicated, or null when the value is not an array
// of uuids (a malformed id must never reach SQL).
export function cleanIdList(raw: unknown): string[] | null {
  if (!Array.isArray(raw)) return null;
  if (!raw.every(isUuid)) return null;
  return Array.from(new Set(raw as string[]));
}

// Shown before someone is taken out of a family (dropSharesOnLeaving).
export const LEAVING_NOTE = "They stop seeing this family's vacations, except the ones they were on or added themselves.";

// Someone whose share the viewer may handle: never their own person.
export function isShareTarget(v: Viewer, facts: PersonFacts | undefined): boolean {
  return facts !== undefined && facts.id !== v.personId && canShareWith(v, facts);
}

export function shareTargetsFrom<T extends { id: string }>(
  v: Viewer,
  visible: readonly T[],
  facts: ReadonlyMap<string, PersonFacts>,
): T[] {
  return visible.filter((p) => isShareTarget(v, facts.get(p.id)));
}

// setTripShares, in its fixed order: visible, may share, then who is picked.
export function decideShares(
  v: Viewer,
  input: {
    trip: { createdBy: string | null; personIds: readonly string[] } | null;
    current: readonly string[];
    ticked: unknown;
    facts: ReadonlyMap<string, PersonFacts>;
    // The people of the vacation's family (shareFamily in share-queries.ts).
    family: readonly string[];
  },
): { ok: true; add: string[]; remove: string[] } | Refusal {
  if (input.trip === null) return { ok: false, error: TRIP_NOT_FOUND };
  if (!canShareTrip(v, input.trip)) return { ok: false, error: CANNOT_SHARE };
  const ticked = cleanIdList(input.ticked);
  if (ticked === null) return { ok: false, error: SHARE_OUTSIDE };
  const targets = new Map<string, PersonFacts>();
  for (const [id, f] of input.facts) if (isShareTarget(v, f)) targets.set(id, f);
  const plan = planShareChange(v, { current: input.current, ticked, targets, family: input.family });
  if (!plan.ok) return { ok: false, error: SHARE_OUTSIDE };
  return { ok: true, add: plan.add, remove: plan.remove };
}

// createTrip: who a new vacation is shared with. Nothing picked means everyone in
// its home family. The creator's own person is never in it: they see it anyway.
// Tagged people are, so taking a wrong tag off later does not hide the vacation.
export function decideNewShares(
  v: Viewer,
  input: { picked: unknown; family: readonly string[]; facts: ReadonlyMap<string, PersonFacts> },
): { ok: true; personIds: string[] } | Refusal {
  const allowed = input.family.filter((id) => isShareTarget(v, input.facts.get(id)));
  if (input.picked === undefined || input.picked === null) return { ok: true, personIds: allowed };
  const picked = cleanIdList(input.picked);
  if (picked === null || picked.some((id) => !allowed.includes(id))) return { ok: false, error: SHARE_OUTSIDE };
  return { ok: true, personIds: picked };
}

// Why someone sees a vacation without a share: they were there, they added it,
// or it is the viewer. Null: only a share decides.
export type SeesBecause = "there" | "added" | "you" | null;
export type SharePerson = { id: string; name: string; isSelf: boolean; sees: SeesBecause };

export type TripSharing = {
  canShare: boolean;
  // The family whose people can be picked; null when the viewer has no part in it.
  family: { name: string; selfRun: boolean } | null;
  people: SharePerson[];
  // Shared with now, but outside that family: can only be taken off.
  outside: { id: string; name: string }[];
  // Every share the viewer may handle, tagged people included.
  sharedIds: string[];
  // "Seen by everyone in the Holm family"
  summary: string;
};

export const NO_SHARING: TripSharing = {
  canShare: false,
  family: null,
  people: [],
  outside: [],
  sharedIds: [],
  summary: "",
};

type Named = { id: string; name: string };

export function sharePeople(
  people: readonly Named[],
  input: { selfId: string | null; tagged: readonly string[]; creatorId: string | null },
): SharePerson[] {
  return people.map(({ id, name }) => {
    const isSelf = id === input.selfId;
    const sees = input.tagged.includes(id) ? "there" : isSelf ? "you" : id === input.creatorId ? "added" : null;
    return { id, name, isSelf, sees };
  });
}

// What the share dialog and its line show, for someone who may share it. Shares
// with people the viewer may not see are left out of everything.
export function buildTripSharing(
  v: Viewer,
  input: {
    family: { name: string; memberIds: readonly string[]; selfRun?: boolean } | null;
    visible: readonly Named[];
    facts: ReadonlyMap<string, PersonFacts>;
    tagged: readonly string[];
    creatorId: string | null;
    shares: readonly string[];
  },
): TripSharing {
  const { family, tagged, creatorId } = input;
  const memberIds = family?.memberIds ?? [];
  const known = input.visible.filter((p) => p.id === v.personId || isShareTarget(v, input.facts.get(p.id)));
  const targets = shareTargetsFrom(v, input.visible, input.facts);
  const sharedIds = targets.map((p) => p.id).filter((id) => input.shares.includes(id));
  const outside = targets.filter((p) => sharedIds.includes(p.id) && !memberIds.includes(p.id) && !tagged.includes(p.id));
  const seers = new Set([...tagged, ...sharedIds]);
  for (const id of [creatorId, v.personId]) if (id !== null && known.some((p) => p.id === id)) seers.add(id);
  return {
    canShare: true,
    family: family && { name: family.name, selfRun: family.selfRun ?? false },
    people: sharePeople(
      known.filter((p) => memberIds.includes(p.id)),
      { selfId: v.personId, tagged, creatorId },
    ),
    outside: outside.map(({ id, name }) => ({ id, name })),
    sharedIds,
    summary: seenBy(seers, family),
  };
}

// "Seen by everyone in the Holm family", or how many people see it.
export function seenBy(
  seers: ReadonlySet<string>,
  family: { name: string; memberIds: readonly string[] } | null,
): string {
  if (family && family.memberIds.length > 1 && family.memberIds.every((id) => seers.has(id))) {
    const more = seers.size - new Set(family.memberIds).size;
    return `Seen by everyone in ${familyLabel(family.name)}${more > 0 ? ` and ${more} ${more === 1 ? "other" : "others"}` : ""}`;
  }
  return `Seen by ${seers.size} ${seers.size === 1 ? "person" : "people"}`;
}

// The two buttons above the list. They leave shares outside the family alone.
export function shareWithAll(selected: readonly string[], people: readonly SharePerson[]): string[] {
  return Array.from(new Set([...selected, ...people.filter((p) => !p.isSelf).map((p) => p.id)]));
}

export function shareWithNobody(selected: readonly string[], people: readonly SharePerson[]): string[] {
  return selected.filter((id) => !people.some((p) => p.id === id));
}

// createTrip (current = []) and setTripPeople: the new tag list, or a refusal
// when it is empty or any new tag is someone the viewer may not tag.
export function decideTags(
  v: Viewer,
  input: { current: readonly string[]; next: unknown; facts: ReadonlyMap<string, PersonFacts> },
): { ok: true; next: string[] } | Refusal {
  const next = cleanIdList(input.next);
  if (next === null) return { ok: false, error: TAG_OUTSIDE };
  if (needsSomeone(next)) return { ok: false, error: NEEDS_SOMEONE };
  const refused = refusedTags(v, { current: input.current, next, targets: input.facts });
  if (refused.length > 0) return { ok: false, error: TAG_OUTSIDE };
  return { ok: true, next };
}

// Tri-state of a whole family from the ticked set.
export function groupState(personIds: readonly string[], ticked: readonly string[]): "none" | "some" | "all" {
  const on = personIds.filter((id) => ticked.includes(id)).length;
  if (on === 0) return "none";
  return on === personIds.length ? "all" : "some";
}

// "Everyone" in the people picker: a fully on family turns all its people off, anything
// else (none or some on) turns all of them on. Order kept, no duplicates.
export function toggleFamily(ticked: readonly string[], personIds: readonly string[]): string[] {
  if (groupState(personIds, ticked) === "all") {
    const drop = new Set(personIds);
    return ticked.filter((id) => !drop.has(id));
  }
  const have = new Set(ticked);
  return [...ticked, ...Array.from(new Set(personIds)).filter((id) => !have.has(id))];
}

// What a new vacation starts with: exactly one family means everyone of it who
// may be tagged; several (or no) families mean nothing until one is picked.
export function defaultFamilySelection(
  families: readonly { memberIds: readonly string[] }[],
  allowedIds: readonly string[],
): string[] {
  if (families.length !== 1) return [];
  const allowed = new Set(allowedIds);
  return Array.from(new Set(families[0].memberIds)).filter((id) => allowed.has(id));
}

// Who a new vacation starts tagged with: the default family selection, or,
// when that is empty (several families, or none), the viewer's own person
// when they have one and may be tagged.
export function initialTagged(
  families: readonly { memberIds: readonly string[] }[],
  allowedIds: readonly string[],
  viewerPersonId: string | null,
): string[] {
  const picked = defaultFamilySelection(families, allowedIds);
  if (picked.length > 0) return picked;
  return viewerPersonId !== null && allowedIds.includes(viewerPersonId) ? [viewerPersonId] : [];
}

// Ids that belong to none of the given families (the "Also on this vacation"
// group of the picker: already tagged, outside the viewer's families).
export function outsideFamilies(
  ids: readonly string[],
  families: readonly { memberIds: readonly string[] }[],
): string[] {
  const inside = new Set(families.flatMap((f) => f.memberIds));
  return ids.filter((id) => !inside.has(id));
}

// The visible people plus those already tagged (who stay), once each, by name.
export function mergeByName<T extends { id: string; name: string }>(a: readonly T[], b: readonly T[]): T[] {
  const out = new Map<string, T>();
  for (const p of [...a, ...b]) if (!out.has(p.id)) out.set(p.id, p);
  return Array.from(out.values()).sort((x, y) => x.name.localeCompare(y.name));
}
