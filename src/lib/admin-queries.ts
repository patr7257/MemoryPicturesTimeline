// Reads for /admin. Server-only. This is the one place that reads across all
// families, and only behind the super admin check. Nine statements in one round,
// all counting done in SQL. Of a family that runs itself only numbers leave
// here: never the name or email of a person, a vacation or a photo.
import "server-only";

import { and, asc, count, eq, isNull, notInArray, sql, type SQL } from "drizzle-orm";

import { getDb } from "@/db";
import { passkey, session, user, verification } from "@/db/auth-schema";
import {
  comments,
  families,
  familyPeople,
  members,
  people,
  photos,
  pushSubscriptions,
  signupRequests,
  trips,
  xpEvents,
} from "@/db/schema";
import { isSuperAdmin, type Viewer } from "@/lib/access-policy";
import { lastWeeks, type AdminFamilyRow } from "@/lib/admin-stats";
import type { MonthRow } from "@/lib/capacity";
import { isMissingTable } from "@/lib/passport/events";
import { isPlanId } from "@/lib/plans";
import { selfRunUserIds } from "@/lib/unsorted-queries";

export type WeekActivity = {
  week: string;
  photos: number;
  vacations: number;
  notes: number;
  signedIn: number;
};

const COUNTS = [
  "families",
  "newFamilies",
  "newSignups",
  "people",
  "logins",
  "vacations",
  "newVacations",
  "photos",
  "newPhotos",
  "photosThisMonth",
  "bytes",
  "unmeasured",
  "unplacedPhotos",
  "unplacedBytes",
  "notes",
  "newNotes",
  "passkeys",
  "passkeyUsers",
  "pushSubscriptions",
  "signupsWaiting",
  "invitesOpen",
  "activeDay",
  "activeWeek",
  "activeMonth",
  "databaseBytes",
] as const;
export type AdminCounts = Record<(typeof COUNTS)[number], number>;

export type AdminOverview = {
  counts: AdminCounts;
  families: AdminFamilyRow[];
  // Every month with uploads, oldest first.
  months: MonthRow[];
  activity: WeekActivity[];
  tables: { name: string; bytes: number }[];
  // Null while the xp_events table does not exist.
  xpEvents: { total: number; lastMonth: number } | null;
  tidy: {
    unplacedTrips: { id: string; title: string; startDate: string }[];
    unsorted: { uploaderId: string; name: string; photos: number; bytes: number }[];
    // Members with no session row on record (sessions expire and are removed).
    neverSignedIn: { email: string; person: string }[];
  };
};

const WEEKS = 12;
const TABLES = 6;
const num = (v: unknown) => Number(v ?? 0);

// Timestamps are stored without a zone, in UTC.
const ago = (days: number) => sql`(now() at time zone 'UTC' - make_interval(days => ${days}))`;
const copenhagen = (col: SQL | (typeof photos)["createdAt"]) => sql`((${col} at time zone 'UTC') at time zone 'Europe/Copenhagen')`;
const epochMs = (col: SQL) => sql`extract(epoch from ${col}) * 1000`;

async function rowsOf(query: SQL): Promise<Record<string, unknown>[]> {
  return (await getDb().execute(query)).rows as Record<string, unknown>[];
}

const countsQuery = () => sql`
  with p as (
    select count(*) as n,
           coalesce(sum(${photos.bytes}), 0) as bytes,
           count(*) filter (where ${photos.bytes} is null) as unmeasured,
           count(*) filter (where ${photos.createdAt} >= ${ago(30)}) as recent,
           count(*) filter (where date_trunc('month', ${copenhagen(photos.createdAt)}) = date_trunc('month', now() at time zone 'Europe/Copenhagen')) as this_month,
           count(*) filter (where ${trips.id} is not null and ${trips.familyId} is null) as unplaced,
           coalesce(sum(${photos.bytes}) filter (where ${trips.id} is not null and ${trips.familyId} is null), 0) as unplaced_bytes
    from ${photos} left join ${trips} on ${trips.id} = ${photos.tripId}
  ), s as (
    select count(distinct ${session.userId}) filter (where ${session.updatedAt} >= ${ago(1)}) as day,
           count(distinct ${session.userId}) filter (where ${session.updatedAt} >= ${ago(7)}) as week,
           count(distinct ${session.userId}) filter (where ${session.updatedAt} >= ${ago(30)}) as month
    from ${session}
  ), f as (
    select count(*) as n,
           count(*) filter (where ${families.createdAt} >= ${ago(30)}) as recent,
           count(*) filter (where ${families.createdAt} >= ${ago(30)} and ${families.selfRun}) as signups
    from ${families}
  ), t as (
    select count(*) as n, count(*) filter (where ${trips.createdAt} >= ${ago(30)}) as recent from ${trips}
  ), c as (
    select count(*) as n, count(*) filter (where ${comments.createdAt} >= ${ago(30)}) as recent from ${comments}
  ), k as (
    select count(*) as n, count(distinct ${passkey.userId}) as users from ${passkey}
  )
  select f.n as "families", f.recent as "newFamilies", f.signups as "newSignups",
         (select count(*) from ${people}) as "people",
         (select count(*) from ${members}) as "logins",
         t.n as "vacations", t.recent as "newVacations",
         p.n as "photos", p.recent as "newPhotos", p.this_month as "photosThisMonth", p.bytes as "bytes",
         p.unmeasured as "unmeasured", p.unplaced as "unplacedPhotos", p.unplaced_bytes as "unplacedBytes",
         c.n as "notes", c.recent as "newNotes",
         k.n as "passkeys", k.users as "passkeyUsers",
         (select count(*) from ${pushSubscriptions}) as "pushSubscriptions",
         (select count(*) from ${signupRequests}) as "signupsWaiting",
         (select count(*) from ${verification} where ${verification.id} like 'invite:%' and ${verification.expiresAt} > ${ago(0)}) as "invitesOpen",
         s.day as "activeDay", s.week as "activeWeek", s.month as "activeMonth",
         pg_database_size(current_database()) as "databaseBytes"
  from p, s, f, t, c, k`;

const familiesQuery = () => sql`
  with t as (
    select ${trips.familyId} as family_id, count(*) as n, max(${trips.createdAt}) as last
    from ${trips} group by 1
  ), p as (
    select ${trips.familyId} as family_id, count(*) as n, coalesce(sum(${photos.bytes}), 0) as bytes,
           count(*) filter (where ${photos.bytes} is null) as unmeasured,
           coalesce(sum(${photos.bytes}) filter (where ${photos.createdAt} >= ${ago(30)}), 0) as growth,
           max(${photos.createdAt}) as last
    from ${photos} join ${trips} on ${trips.id} = ${photos.tripId} group by 1
  ), c as (
    select ${trips.familyId} as family_id, max(${comments.createdAt}) as last
    from ${comments} join ${trips} on ${trips.id} = ${comments.tripId} group by 1
  ), m as (
    select ${familyPeople.familyId} as family_id, count(distinct ${familyPeople.personId}) as people, count(distinct ${members.id}) as logins
    from ${familyPeople} left join ${members} on ${members.personId} = ${familyPeople.personId} group by 1
  )
  select ${families.id} as id, ${families.name} as name, ${families.plan} as plan,
         m.people, m.logins, t.n as vacations, p.n as photos, p.bytes, p.unmeasured, p.growth,
         ${epochMs(sql`p.last`)} as last_upload, ${epochMs(sql`greatest(p.last, t.last, c.last)`)} as last_activity
  from ${families}
  left join t on t.family_id = ${families.id}
  left join p on p.family_id = ${families.id}
  left join c on c.family_id = ${families.id}
  left join m on m.family_id = ${families.id}
  order by ${families.name}`;

const monthsQuery = () => sql`
  select to_char(${copenhagen(photos.createdAt)}, 'YYYY-MM') as month, count(*) as photos, coalesce(sum(${photos.bytes}), 0) as bytes
  from ${photos} group by 1 order by 1`;

// Four counts per week, the Monday as yyyy-mm-dd.
function weeksQuery(firstWeek: string) {
  const week = (col: (typeof photos)["createdAt"] | (typeof trips)["createdAt"] | (typeof comments)["createdAt"] | (typeof session)["createdAt"]) =>
    sql`to_char(date_trunc('week', ${copenhagen(sql`${col}`)}), 'YYYY-MM-DD')`;
  // One day early covers the offset between UTC and Copenhagen.
  const since = sql`(${firstWeek}::timestamp - interval '1 day')`;
  return sql`
    select 'photos' as kind, ${week(photos.createdAt)} as week, count(*) as n from ${photos} where ${photos.createdAt} >= ${since} group by 2
    union all select 'vacations', ${week(trips.createdAt)}, count(*) from ${trips} where ${trips.createdAt} >= ${since} group by 2
    union all select 'notes', ${week(comments.createdAt)}, count(*) from ${comments} where ${comments.createdAt} >= ${since} group by 2
    union all select 'signedIn', ${week(session.createdAt)}, count(distinct ${session.userId}) from ${session} where ${session.createdAt} >= ${since} group by 2`;
}

const tablesQuery = () => sql`
  select c.relname as name, pg_total_relation_size(c.oid) as bytes
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r'
  order by 2 desc limit ${TABLES}`;

// app_open is one row per person and Copenhagen day, which is exact; a session
// is only touched about once a day.
const xpQuery = () => sql`
  with today as (select (now() at time zone 'Europe/Copenhagen')::date as d)
  select count(*) as total,
         count(*) filter (where ${xpEvents.day} > d - 30) as last_month,
         count(distinct ${xpEvents.userId}) filter (where ${xpEvents.kind} = 'app_open' and ${xpEvents.day} = d) as day,
         count(distinct ${xpEvents.userId}) filter (where ${xpEvents.kind} = 'app_open' and ${xpEvents.day} > d - 7) as week,
         count(distinct ${xpEvents.userId}) filter (where ${xpEvents.kind} = 'app_open' and ${xpEvents.day} > d - 30) as month
  from ${xpEvents}, today`;

export async function getAdminOverview(viewer: Viewer): Promise<AdminOverview | null> {
  if (!isSuperAdmin(viewer)) return null;
  const db = getDb();
  const weeks = lastWeeks(new Date(), WEEKS);

  const [[countRow], familyRows, monthRows, weekRows, tableRows, xpRows, unplacedTrips, unsortedRows, neverSignedIn] = await Promise.all([
    rowsOf(countsQuery()),
    rowsOf(familiesQuery()),
    rowsOf(monthsQuery()),
    rowsOf(weeksQuery(weeks[0])),
    rowsOf(tablesQuery()),
    rowsOf(xpQuery()).catch((err: unknown) => {
      if (isMissingTable(err)) return null;
      throw err;
    }),
    // Vacations with no home family yet. A family that runs itself has none.
    db
      .select({ id: trips.id, title: trips.title, startDate: trips.startDate })
      .from(trips)
      .where(isNull(trips.familyId))
      .orderBy(asc(trips.startDate)),
    // Unsorted photos (no vacation) per uploader.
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
  ]);

  const counts = Object.fromEntries(COUNTS.map((k) => [k, num(countRow[k])])) as AdminCounts;
  const xp = xpRows?.[0] ?? null;
  if (xp) {
    counts.activeDay = Math.max(counts.activeDay, num(xp.day));
    counts.activeWeek = Math.max(counts.activeWeek, num(xp.week));
    counts.activeMonth = Math.max(counts.activeMonth, num(xp.month));
  }
  const inWeek = new Map(weekRows.map((r) => [`${r.kind}:${r.week}`, num(r.n)]));
  const dateOf = (ms: unknown) => (ms === null ? null : new Date(num(ms)));

  return {
    counts,
    families: familyRows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      planId: isPlanId(r.plan) ? r.plan : "free",
      people: num(r.people),
      logins: num(r.logins),
      vacations: num(r.vacations),
      photos: num(r.photos),
      usedBytes: num(r.bytes),
      unmeasured: num(r.unmeasured),
      lastUploadAt: dateOf(r.last_upload),
      growthBytes: num(r.growth),
      lastActivityAt: dateOf(r.last_activity),
    })),
    months: monthRows.map((r) => ({ month: String(r.month), photos: num(r.photos), bytes: num(r.bytes) })),
    activity: weeks.map((week) => ({
      week,
      photos: inWeek.get(`photos:${week}`) ?? 0,
      vacations: inWeek.get(`vacations:${week}`) ?? 0,
      notes: inWeek.get(`notes:${week}`) ?? 0,
      signedIn: inWeek.get(`signedIn:${week}`) ?? 0,
    })),
    tables: tableRows.map((r) => ({ name: String(r.name), bytes: num(r.bytes) })),
    xpEvents: xp && { total: num(xp.total), lastMonth: num(xp.last_month) },
    tidy: {
      unplacedTrips,
      unsorted: unsortedRows.map((r) => ({ uploaderId: r.uploaderId, name: r.name, photos: num(r.n), bytes: num(r.bytes) })),
      neverSignedIn,
    },
  };
}
