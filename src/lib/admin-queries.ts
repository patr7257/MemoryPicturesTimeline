// Reads for /admin. Server-only. This is the one place that reads across all
// families, and only behind the super admin check.
import "server-only";

import { and, asc, count, countDistinct, eq, gte, isNull, max, notInArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { session, user } from "@/db/auth-schema";
import {
  comments,
  families,
  familyPeople,
  members,
  people,
  photos,
  pushSubscriptions,
  trips,
} from "@/db/schema";
import { isSuperAdmin, type Viewer } from "@/lib/access-policy";
import { lastWeeks, type FamilyRow } from "@/lib/admin-stats";
import { isPlanId } from "@/lib/plans";
import { selfRunUserIds } from "@/lib/unsorted-queries";
import { familyUsage } from "@/lib/usage-queries";

export type WeekActivity = {
  week: string;
  photos: number;
  vacations: number;
  notes: number;
  signedIn: number;
};

export type AdminOverview = {
  totals: {
    families: number;
    people: number;
    logins: number;
    vacations: number;
    photos: number;
    bytes: number;
  };
  families: FamilyRow[];
  attention: {
    unplacedTrips: { id: string; title: string; startDate: string }[];
    // Photos and bytes inside vacations without a home family.
    unplaced: { photos: number; bytes: number };
    unmeasuredPhotos: number;
    unsorted: { uploaderId: string; name: string; photos: number; bytes: number }[];
    // Members with no session row on record (sessions expire and are removed).
    neverSignedIn: { email: string; person: string }[];
  };
  activity: WeekActivity[];
  pushSubscriptions: number;
};

const WEEKS = 12;
const num = (v: unknown) => Number(v ?? 0);

// The Monday (Copenhagen) of a stored timestamp, as yyyy-mm-dd text. The
// buckets assume the database session time zone is UTC (Neon's default).
const weekOf = (col: Parameters<typeof sql>[1]) =>
  sql<string>`to_char(date_trunc('week', (${col} at time zone 'UTC') at time zone 'Europe/Copenhagen'), 'YYYY-MM-DD')`;

export async function getAdminOverview(viewer: Viewer): Promise<AdminOverview | null> {
  if (!isSuperAdmin(viewer)) return null;
  const db = getDb();
  const weeks = lastWeeks(new Date(), WEEKS);
  // One day before the first Monday covers the offset between UTC and Copenhagen.
  const since = new Date(Date.parse(`${weeks[0]}T00:00:00Z`) - 86_400_000);

  const photoWeek = weekOf(photos.createdAt);
  const tripWeek = weekOf(trips.createdAt);
  const noteWeek = weekOf(comments.createdAt);
  const sessionWeek = weekOf(session.createdAt);

  const [
    familyRows,
    peopleByFamily,
    loginsByFamily,
    tripsByFamily,
    lastUploadByFamily,
    [totalsRow],
    [peopleTotal],
    [loginTotal],
    [tripTotal],
    unplacedTrips,
    [unmeasuredRow],
    [unplacedRow],
    unsortedRows,
    neverRows,
    photoWeeks,
    tripWeeks,
    noteWeeks,
    sessionWeeks,
    [pushRow],
  ] = await Promise.all([
    // Every family with its plan.
    db.select({ id: families.id, name: families.name, plan: families.plan }).from(families).orderBy(asc(families.name)),
    // People per family.
    db.select({ familyId: familyPeople.familyId, n: count() }).from(familyPeople).groupBy(familyPeople.familyId),
    // Logins per family: members whose person is in the family.
    db
      .select({ familyId: familyPeople.familyId, n: countDistinct(members.id) })
      .from(members)
      .innerJoin(familyPeople, eq(familyPeople.personId, members.personId))
      .groupBy(familyPeople.familyId),
    // Vacations per home family.
    db.select({ familyId: trips.familyId, n: count() }).from(trips).groupBy(trips.familyId),
    // Latest upload per home family.
    db
      .select({ familyId: trips.familyId, last: max(photos.createdAt) })
      .from(photos)
      .innerJoin(trips, eq(trips.id, photos.tripId))
      .groupBy(trips.familyId),
    // Photo count and stored bytes over everything, unsorted photos included.
    db.select({ n: count(), bytes: sql<string>`coalesce(sum(${photos.bytes}), 0)` }).from(photos),
    db.select({ n: count() }).from(people),
    db.select({ n: count() }).from(members),
    db.select({ n: count() }).from(trips),
    // Vacations with no home family yet.
    db
      .select({ id: trips.id, title: trips.title, startDate: trips.startDate })
      .from(trips)
      .where(isNull(trips.familyId))
      .orderBy(asc(trips.startDate)),
    // Photos with no stored size.
    db.select({ n: count() }).from(photos).where(isNull(photos.bytes)),
    // Photos and bytes in vacations without a home family.
    db
      .select({ n: count(), bytes: sql<string>`coalesce(sum(${photos.bytes}), 0)` })
      .from(photos)
      .innerJoin(trips, eq(trips.id, photos.tripId))
      .where(isNull(trips.familyId)),
    // Unsorted photos (no vacation) per uploader. Names and emails of people in
    // families that run themselves are never listed, here or below.
    db
      .select({
        uploaderId: photos.uploaderId,
        name: user.name,
        n: count(),
        bytes: sql<string>`coalesce(sum(${photos.bytes}), 0)`,
      })
      .from(photos)
      .innerJoin(user, eq(user.id, photos.uploaderId))
      .where(and(isNull(photos.tripId), notInArray(photos.uploaderId, selfRunUserIds())))
      .groupBy(photos.uploaderId, user.name)
      .orderBy(asc(user.name)),
    // Members with no user row, or a user with no session row at all.
    db
      .select({ email: members.email, person: people.name })
      .from(members)
      .innerJoin(people, eq(people.id, members.personId))
      .leftJoin(user, eq(user.email, members.email))
      .leftJoin(session, eq(session.userId, user.id))
      .where(and(isNull(session.id), eq(people.selfRun, false)))
      .orderBy(asc(members.email)),
    // Weekly activity, four grouped counts.
    db.select({ week: photoWeek, n: count() }).from(photos).where(gte(photos.createdAt, since)).groupBy(photoWeek),
    db.select({ week: tripWeek, n: count() }).from(trips).where(gte(trips.createdAt, since)).groupBy(tripWeek),
    db.select({ week: noteWeek, n: count() }).from(comments).where(gte(comments.createdAt, since)).groupBy(noteWeek),
    db
      .select({ week: sessionWeek, n: countDistinct(session.userId) })
      .from(session)
      .where(gte(session.createdAt, since))
      .groupBy(sessionWeek),
    db.select({ n: count() }).from(pushSubscriptions),
  ]);

  const usage = await familyUsage(familyRows.map((f) => f.id));
  const byId = <T extends { familyId: string | null; n: unknown }>(rows: T[]) =>
    new Map(rows.filter((r) => r.familyId !== null).map((r) => [r.familyId as string, num(r.n)]));
  const peopleMap = byId(peopleByFamily);
  const loginMap = byId(loginsByFamily);
  const tripMap = byId(tripsByFamily);
  const lastMap = new Map(
    lastUploadByFamily.filter((r) => r.familyId !== null).map((r) => [r.familyId as string, r.last]),
  );

  const familyList: FamilyRow[] = familyRows.map((f) => {
    const u = usage.get(f.id);
    return {
      id: f.id,
      name: f.name,
      planId: isPlanId(f.plan) ? f.plan : "free",
      people: peopleMap.get(f.id) ?? 0,
      logins: loginMap.get(f.id) ?? 0,
      vacations: tripMap.get(f.id) ?? 0,
      photos: u?.photos ?? 0,
      usedBytes: u?.usedBytes ?? 0,
      unmeasured: u?.unmeasured ?? 0,
      lastUploadAt: lastMap.get(f.id) ?? null,
    };
  });

  const weekMap = (rows: { week: string; n: unknown }[]) => new Map(rows.map((r) => [r.week, num(r.n)]));
  const pw = weekMap(photoWeeks);
  const tw = weekMap(tripWeeks);
  const nw = weekMap(noteWeeks);
  const sw = weekMap(sessionWeeks);

  return {
    totals: {
      families: familyRows.length,
      people: num(peopleTotal.n),
      logins: num(loginTotal.n),
      vacations: num(tripTotal.n),
      photos: num(totalsRow.n),
      bytes: num(totalsRow.bytes),
    },
    families: familyList,
    attention: {
      unplacedTrips,
      unplaced: { photos: num(unplacedRow.n), bytes: num(unplacedRow.bytes) },
      unmeasuredPhotos: num(unmeasuredRow.n),
      unsorted: unsortedRows.map((r) => ({
        uploaderId: r.uploaderId,
        name: r.name,
        photos: num(r.n),
        bytes: num(r.bytes),
      })),
      neverSignedIn: neverRows,
    },
    activity: weeks.map((week) => ({
      week,
      photos: pw.get(week) ?? 0,
      vacations: tw.get(week) ?? 0,
      notes: nw.get(week) ?? 0,
      signedIn: sw.get(week) ?? 0,
    })),
    pushSubscriptions: num(pushRow.n),
  };
}
