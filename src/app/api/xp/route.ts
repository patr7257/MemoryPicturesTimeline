import { and, count, eq } from "drizzle-orm";

import { getDb } from "@/db";
import { xpEvents } from "@/db/schema";
import { findVisibleTrip, getViewerOrNull } from "@/lib/access";
import type { Viewer } from "@/lib/access-policy";
import { announceRank } from "@/lib/notifications/announce";
import { isMissingTable, parseXpReport, recordXpEvent, type XpEventStore } from "@/lib/passport/events";

function dbStore(viewer: Viewer): XpEventStore {
  const db = getDb();
  return {
    visibleTrip: (tripId) => findVisibleTrip(viewer, tripId),
    async countOnDay(kind, day) {
      const [row] = await db
        .select({ n: count() })
        .from(xpEvents)
        .where(and(eq(xpEvents.userId, viewer.userId), eq(xpEvents.kind, kind), eq(xpEvents.day, day)));
      return Number(row?.n ?? 0);
    },
    async insert(rows) {
      await db
        .insert(xpEvents)
        .values(rows.map((r) => ({ ...r, userId: viewer.userId })))
        .onConflictDoNothing();
    },
  };
}

// The app reports that something was done (src/lib/passport/report.ts). Only
// known kinds, only vacations the viewer may see, and a repeat changes nothing.
export async function POST(req: Request): Promise<Response> {
  const viewer = await getViewerOrNull();
  if (!viewer) return new Response(null, { status: 401 });
  const report = parseXpReport(await req.json().catch(() => null));
  if (!report) return Response.json({ error: "Bad request" }, { status: 400 });
  // Without a person there is no passport to count for.
  if (viewer.personId === null) return new Response(null, { status: 204 });
  try {
    const result = await recordXpEvent(dbStore(viewer), viewer, report, Date.now());
    // Opening the app is reported on every load, so the daily job looks after that.
    if (result === "recorded" && report.kind !== "app_open") announceRank(viewer.personId);
    return new Response(null, { status: result === "not_found" ? 404 : 204 });
  } catch (err) {
    // Before the migration has run nothing is counted; that is not an error.
    if (isMissingTable(err)) return new Response(null, { status: 204 });
    throw err;
  }
}
