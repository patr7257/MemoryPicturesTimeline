// Server-only reads for the passport. Everyone gets the same XP total, so this
// file reads ALL vacations of a person, also those the viewer may not open: the
// one exception to "never query trips unfiltered". The raw facts stay in here;
// only the redacted view, and numbers, leave.
import "server-only";

import { cache } from "react";
import { and, eq, inArray, isNotNull, or, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { passkey, user } from "@/db/auth-schema";
import {
  comments,
  members,
  personCountries,
  photos,
  pushSubscriptions,
  tripPeople,
  trips,
  xpEvents,
} from "@/db/schema";
import { visibleTripIds } from "@/lib/access";
import { canSeeCountries, isSuperAdmin, isUuid, type Viewer } from "@/lib/access-policy";
import { getFamilyScope } from "@/lib/active-family-queries";
import { isCountryKey } from "@/lib/country-catalog";
import { countryKeyNear } from "@/lib/country-lookup";
import { getPersonTarget } from "@/lib/country-queries";
import { getVisiblePeople } from "@/lib/family-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { inVacation } from "@/lib/photo-move";
import { isMissingTable, type XpEventKind } from "./events";
import type { LoginFacts, PersonFacts, PhotoFact, VacationFact, XpEventFact } from "./facts";
import { designOf, regionOf } from "./stamp-source";
import type { PassportView, RankProgress } from "./types";
import { buildPassportView, progressOf } from "./view";

type EventRow = XpEventFact & { userId: string };

// Null while the table does not exist (its migration is run by hand).
async function loadEvents(userIds: string[]): Promise<EventRow[] | null> {
  try {
    const rows = await getDb().select().from(xpEvents).where(inArray(xpEvents.userId, userIds));
    return rows.map((r) => ({ ...r, kind: r.kind as XpEventKind, createdAt: r.createdAt.getTime() }));
  } catch (err) {
    if (isMissingTable(err)) return null;
    throw err;
  }
}

function groupBy<T, K>(rows: readonly T[], keyOf: (row: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const r of rows) {
    const list = out.get(keyOf(r));
    if (list) list.push(r);
    else out.set(keyOf(r), [r]);
  }
  return out;
}

const earliest = (dates: (Date | null)[]): number | null =>
  dates.length === 0 ? null : Math.min(...dates.map((d) => d?.getTime() ?? 0));

// One read per table, whatever the number of people.
async function loadFacts(personIds: readonly string[]): Promise<Map<string, PersonFacts>> {
  const ids = [...new Set(personIds)];
  if (ids.length === 0) return new Map();
  const db = getDb();
  const logins = await db
    .select({ personId: members.personId, userId: user.id })
    .from(members)
    .innerJoin(user, sql`${members.email} = lower(${user.email})`)
    .where(inArray(members.personId, ids));
  const userIds = logins.map((l) => l.userId);

  const tagged = db.select({ id: tripPeople.tripId }).from(tripPeople).where(inArray(tripPeople.personId, ids));
  const uploadedTo = db.select({ id: photos.tripId }).from(photos).where(inArray(photos.uploaderId, userIds));
  const wroteOn = db.select({ id: comments.tripId }).from(comments).where(inArray(comments.authorId, userIds));

  const [tripRows, tagRows, photoRows, visitedRows, noteRows, passkeys, subscriptions, invited, events] =
    await Promise.all([
      db
        .select({
          id: trips.id,
          title: trips.title,
          startDate: trips.startDate,
          endDate: trips.endDate,
          place: trips.locationName,
          hasDescription: sql<boolean>`coalesce(trim(${trips.description}), '') <> ''`,
          coverPhotoId: trips.coverPhotoId,
          lat: trips.lat,
          lng: trips.lng,
          createdBy: trips.createdBy,
          createdAt: trips.createdAt,
        })
        .from(trips)
        .where(
          or(
            inArray(trips.id, tagged),
            inArray(trips.createdBy, userIds),
            inArray(trips.id, uploadedTo),
            inArray(trips.id, wroteOn),
          ),
        ),
      db
        .select({ tripId: tripPeople.tripId, personId: tripPeople.personId })
        .from(tripPeople)
        .where(inArray(tripPeople.tripId, tagged)),
      db
        .select({
          id: photos.id,
          tripId: photos.tripId,
          uploaderId: photos.uploaderId,
          createdAt: photos.createdAt,
          takenAt: photos.takenAt,
          lat: photos.lat,
          lng: photos.lng,
          city: photos.city,
          hasCaption: sql<boolean>`coalesce(${photos.caption}, '') <> ''`,
        })
        .from(photos)
        .where(
          and(isNotNull(photos.tripId), or(inArray(photos.tripId, tagged), inArray(photos.uploaderId, userIds))),
        ),
      // Never the note, nor that there is one.
      db
        .select({
          personId: personCountries.personId,
          countryKey: personCountries.countryKey,
          year: personCountries.year,
          byHand: sql<boolean>`${personCountries.updatedBy} is not null`,
          createdAt: personCountries.createdAt,
        })
        .from(personCountries)
        .where(and(inArray(personCountries.personId, ids), eq(personCountries.status, "visited"))),
      db
        .select({
          authorId: comments.authorId,
          tripId: comments.tripId,
          photoId: comments.photoId,
          createdAt: comments.createdAt,
        })
        .from(comments)
        .where(inArray(comments.authorId, userIds)),
      db
        .select({ userId: passkey.userId, createdAt: passkey.createdAt })
        .from(passkey)
        .where(inArray(passkey.userId, userIds)),
      db
        .select({ userId: pushSubscriptions.userId, createdAt: pushSubscriptions.createdAt })
        .from(pushSubscriptions)
        .where(inArray(pushSubscriptions.userId, userIds)),
      db
        .select({ invitedBy: members.invitedBy, personId: members.personId, createdAt: user.createdAt })
        .from(members)
        .innerJoin(user, sql`${members.email} = lower(${user.email})`)
        .where(inArray(members.invitedBy, userIds)),
      loadEvents(userIds),
    ]);

  const locate = async (lat: number | null, lng: number | null) =>
    lat === null || lng === null ? null : countryKeyNear(lat, lng);
  const photoFacts = await Promise.all(
    inVacation(photoRows).map(
      async (p): Promise<PhotoFact & { tripId: string }> => ({
        id: p.id,
        tripId: p.tripId,
        uploaderId: p.uploaderId,
        createdAt: p.createdAt.getTime(),
        takenAt: p.takenAt?.getTime() ?? null,
        located: p.lat !== null && p.lng !== null,
        countryKey: await locate(p.lat, p.lng),
        city: p.city,
        hasCaption: p.hasCaption,
      }),
    ),
  );
  const photosByTrip = groupBy(photoFacts, (p) => p.tripId);
  const tagsByTrip = groupBy(tagRows, (t) => t.tripId);
  const vacations = await Promise.all(
    tripRows.map(
      async (t): Promise<VacationFact> => ({
        id: t.id,
        title: t.title,
        startDate: t.startDate,
        endDate: t.endDate,
        place: t.place,
        placeKey: await locate(t.lat, t.lng),
        createdBy: t.createdBy,
        createdAt: t.createdAt.getTime(),
        peopleCount: tagsByTrip.get(t.id)?.length ?? 0,
        complete: t.coverPhotoId !== null && t.endDate !== null && !!t.place?.trim() && t.hasDescription,
        photos: photosByTrip.get(t.id) ?? [],
      }),
    ),
  );

  const usersOf = groupBy(logins, (l) => l.personId);
  const tripsOf = groupBy(tagRows, (t) => t.personId);
  const visitedOf = groupBy(visitedRows, (r) => r.personId);
  const byId = new Map(vacations.map((v) => [v.id, v]));

  const loginFacts = (personId: string): LoginFacts | null => {
    const own = usersOf.get(personId)?.map((l) => l.userId) ?? [];
    if (own.length === 0) return null;
    const mine = (id: string | null) => id !== null && own.includes(id);
    const notes = noteRows
      .filter((n) => mine(n.authorId))
      .map((n) => ({ tripId: n.tripId, photoId: n.photoId, createdAt: n.createdAt.getTime() }));
    const noted = new Set(notes.map((n) => n.tripId));
    const relatives = groupBy(
      invited.filter((m) => mine(m.invitedBy) && m.personId !== personId),
      (m) => m.personId,
    );
    return {
      userIds: own,
      touched: vacations.filter(
        (v) => mine(v.createdBy) || noted.has(v.id) || v.photos.some((p) => mine(p.uploaderId)),
      ),
      notes,
      pushSince: earliest(subscriptions.filter((s) => mine(s.userId)).map((s) => s.createdAt)),
      passkeySince: earliest(passkeys.filter((k) => mine(k.userId)).map((k) => k.createdAt)),
      relatives: [...relatives.values()].map((rows) => earliest(rows.map((r) => r.createdAt))!),
      events: events && events.filter((e) => mine(e.userId)),
    };
  };

  return new Map(
    ids.map((personId) => [
      personId,
      {
        personId,
        visited: (visitedOf.get(personId) ?? [])
          .filter((r) => isCountryKey(r.countryKey))
          .map((r) => ({ countryKey: r.countryKey, year: r.year, byHand: r.byHand, createdAt: r.createdAt.getTime() })),
        vacations: (tripsOf.get(personId) ?? []).flatMap((t) => byId.get(t.tripId) ?? []),
        login: loginFacts(personId),
      },
    ]),
  );
}

// The passport of a person (null: the viewer's own) as this viewer may see it.
// Null for a login without a person, and for an id that does not exist or that
// the viewer may not see: the two look the same.
export async function getPassportView(viewer: Viewer, personId: string | null): Promise<PassportView | null> {
  const targetId = personId ?? viewer.personId;
  if (targetId === null || !isUuid(targetId)) return null;
  const target = await getPersonTarget(targetId);
  if (!target || !canSeeCountries(viewer, target)) return null;

  const scope = await getFamilyScope(viewer);
  // Without an active family the ranking is the viewer alone.
  const ranked = scope.people.filter((p) => scope.active !== null || p.id === viewer.personId);
  // Colours as /countries gives them, unless the person is outside the active family.
  const inScope = scope.people.some((p) => p.id === target.id);
  const [visible, facts, coloured] = await Promise.all([
    visibleTripIds(viewer),
    loadFacts([target.id, ...ranked.map((p) => p.id)]),
    inScope ? scope.people : getVisiblePeople(viewer),
  ]);
  const familyColors = resolvePersonColors(scope.people);
  const colors = inScope ? familyColors : resolvePersonColors(coloured);
  const holds = (f: { memberIds: string[] }) => f.memberIds.includes(target.id);
  const family = scope.active && holds(scope.active) ? scope.active : scope.families.find(holds);
  const isOwn = target.id === viewer.personId;

  return buildPassportView({
    person: { id: target.id, name: target.name, color: colors[target.id], familyName: family?.name ?? null },
    isOwn,
    showLines: isOwn || (!target.hasLogin && isSuperAdmin(viewer)),
    viewerPersonId: viewer.personId,
    rankingPeople: ranked.map((p) => ({ id: p.id, name: p.name, color: familyColors[p.id] })),
    facts,
    visible,
    now: Date.now(),
    designOf,
    regionOf,
  });
}

// The rank level of every login of these people, for the bell: each is told only
// about their own.
export async function rankLevels(personIds: readonly string[]): Promise<{ userId: string; level: number }[]> {
  const now = Date.now();
  return [...(await loadFacts(personIds)).values()].flatMap((facts) => {
    const level = progressOf(facts, now, regionOf).rank.level;
    return (facts.login?.userIds ?? []).map((userId) => ({ userId, level }));
  });
}

// The viewer's own rank, for the navigation. Null without a person. It sits on
// every page, so a failure is logged and shows no rank instead of an error.
export const getRankProgress = cache(async (viewer: Viewer): Promise<RankProgress | null> => {
  if (viewer.personId === null) return null;
  try {
    const facts = (await loadFacts([viewer.personId])).get(viewer.personId);
    return facts ? progressOf(facts, Date.now(), regionOf) : null;
  } catch (err) {
    console.error("[passport] rank failed", err instanceof Error ? err.name : "error");
    return null;
  }
});
