import { timingSafeEqual } from "node:crypto";

import { after } from "next/server";

import { getDb } from "@/db";
import { pushDispatchLog, trips } from "@/db/schema";
import { dailyUpkeep, recordOnThisDay } from "@/lib/notifications/announce";
import { onThisDayPayload } from "@/lib/push/copy";
import { tripAudienceUserIds } from "@/lib/access";
import { usersWhoMayUse } from "@/lib/feature-access";
import { mailCapacityWarnings } from "@/lib/capacity-mail-server";
import { copenhagenDay, dayKey, groupByVisibleMatches, tripsOnThisDay } from "@/lib/push/on-this-day";
import { broadcastPush, pushEnabled } from "@/lib/push/send";

// Daily trigger, called by an external scheduler:
//   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://vacationtimeline.com/api/cron/on-this-day
// Idempotent per Copenhagen calendar day via push_dispatch_log. The bell gets its
// rows here too (one per person and vacation, also idempotent), and is tidied up.

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = req.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: Request): Promise<Response> {
  if (!process.env.CRON_SECRET) {
    return Response.json({ error: "CRON_SECRET not configured" }, { status: 503 });
  }
  if (!authorized(req)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const today = copenhagenDay(new Date());
  const key = dayKey(today);
  const db = getDb();

  const matches = tripsOnThisDay(
    await db.select({ id: trips.id, title: trips.title, startDate: trips.startDate }).from(trips),
    today,
  );
  // A member is only reminded of trips they may see, and with a plan that holds the
  // reminders.
  const audienceByTrip = new Map<string, string[]>();
  for (const m of matches) audienceByTrip.set(m.id, await usersWhoMayUse(await tripAudienceUserIds(m.id), "on_this_day"));
  await recordOnThisDay(key, audienceByTrip);
  after(dailyUpkeep);

  // Dev shares the prod database: with sending off, send nothing and, above all,
  // do not burn today's idempotency slot.
  if (!pushEnabled()) return Response.json({ skipped: "push disabled" });
  await mailCapacityWarnings();
  if (matches.length === 0) return Response.json({ day: key, trips: 0, sent: 0 });

  // Claim the day first: the primary key makes a concurrent or repeated call a no-op.
  const claimed = await db
    .insert(pushDispatchLog)
    .values({ key: `on_this_day:${key}` })
    .onConflictDoNothing()
    .returning({ key: pushDispatchLog.key });
  if (claimed.length === 0) return Response.json({ day: key, skipped: "already sent" });

  let sent = 0;
  for (const group of groupByVisibleMatches(matches, audienceByTrip)) {
    const payload = onThisDayPayload(group.items, key);
    if (payload) sent += await broadcastPush("on_this_day", payload, { onlyUserIds: group.userIds });
  }
  return Response.json({ day: key, trips: matches.length, sent });
}
