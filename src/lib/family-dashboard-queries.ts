// The figures at the top of a family's page. Server-only.
import "server-only";

import { and, count, eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { photos, trips } from "@/db/schema";
import { visibleTripIds } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import { multiStats } from "@/lib/countries";
import { getVisitedByPerson } from "@/lib/country-queries";
import type { FamilyFigures } from "@/lib/family-dashboard";
import { vacationsIn } from "@/lib/usage-queries";

// A vacation that has not begun is not a day away yet. The family's calendar,
// like the year limit of a visited country.
const TODAY = sql`(now() at time zone 'Europe/Copenhagen')::date`;

// family: one the viewer may look at (findVisibleFamily). Only the plain number
// of vacations covers those the viewer may not open.
export async function getFamilyFigures(viewer: Viewer, family: { id: string; memberIds: string[] }): Promise<FamilyFigures> {
  const [vacations, visited, own] = await Promise.all([
    vacationsIn(family.id),
    getVisitedByPerson(viewer, family.memberIds),
    openVacations(viewer, family.id),
  ]);
  const { total, shared } = multiStats(visited);
  return { vacations, ...own, countries: total, sharedCountries: shared };
}

async function openVacations(viewer: Viewer, familyId: string) {
  const visible = await visibleTripIds(viewer);
  const open = and(eq(trips.familyId, familyId), visible === "all" ? undefined : inArray(trips.id, [...visible]));
  const db = getDb();
  const year = sql`extract(year from ${trips.startDate})`;
  const begun = sql`filter (where ${trips.startDate} <= ${TODAY})`;
  const [[t], [p], [d]] = await Promise.all([
    db
      .select({
        seen: count(),
        years: sql<string>`count(distinct ${year}) ${begun}`,
        first: sql<string | null>`min(${year}) ${begun}`,
        last: sql<string | null>`max(${year}) ${begun}`,
      })
      .from(trips)
      .where(open),
    db.select({ n: count() }).from(photos).innerJoin(trips, eq(trips.id, photos.tripId)).where(open),
    db
      .select({ n: sql<string>`count(distinct away.day)` })
      .from(trips)
      .crossJoinLateral(
        sql`generate_series(${trips.startDate}::timestamp, least(coalesce(${trips.endDate}, ${trips.startDate}), ${TODAY})::timestamp, interval '1 day') as away(day)`,
      )
      .where(open),
  ]);
  const yearOf = (raw: string | null | undefined) => (raw == null ? null : Number(raw));
  return {
    seen: Number(t?.seen ?? 0),
    photos: Number(p?.n ?? 0),
    days: Number(d?.n ?? 0),
    years: Number(t?.years ?? 0),
    firstYear: yearOf(t?.first),
    lastYear: yearOf(t?.last),
  };
}
