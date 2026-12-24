// The notifications table. It arrives by a migration that is run by hand, maybe
// after the deploy: until then nothing is listed and everything else works.
import "server-only";

import { and, desc, eq, inArray, isNotNull, isNull, lt, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { isMissingTable } from "@/lib/passport/events";
import type { NotificationRow } from "./items";
import { KEEP_READ_DAYS, MAX_PER_PERSON, type NotificationEvent } from "./rules";

async function orMissing<T>(run: Promise<T>, missing: T): Promise<T> {
  try {
    return await run;
  } catch (err) {
    if (isMissingTable(err)) return missing;
    throw err;
  }
}

export async function addNotifications(
  userIds: string[],
  event: NotificationEvent,
  readAt: Date | null = null,
): Promise<string[] | null> {
  const createdAt = event.at ?? new Date();
  const insert = getDb()
    .insert(notifications)
    .values(
      userIds.map((userId) => ({
        userId,
        key: event.key,
        type: event.type,
        tripId: event.tripId ?? null,
        familyId: event.familyId ?? null,
        actorId: event.actorId ?? null,
        data: event.data ?? {},
        createdAt,
        readAt,
      })),
    );
  const written = event.grows
    ? insert.onConflictDoUpdate({
        target: [notifications.userId, notifications.key],
        set: { createdAt, readAt: null },
        setWhere: lt(notifications.createdAt, createdAt),
      })
    : insert.onConflictDoNothing();
  const rows = await orMissing(written.returning({ userId: notifications.userId }), null);
  return rows && rows.map((r) => r.userId);
}

// A little more than is kept: the clean-up runs once a day.
export async function readNotifications(userId: string, unreadOnly = false): Promise<NotificationRow[]> {
  return orMissing(
    getDb()
      .select()
      .from(notifications)
      .where(and(eq(notifications.userId, userId), unreadOnly ? isNull(notifications.readAt) : undefined))
      .orderBy(desc(notifications.createdAt))
      .limit(MAX_PER_PERSON + 100),
    [],
  );
}

export async function markNotificationsRead(userId: string, key: string | "all"): Promise<void> {
  await orMissing(
    getDb()
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.userId, userId),
          isNull(notifications.readAt),
          key === "all" ? undefined : eq(notifications.key, key),
        ),
      )
      .then(() => undefined),
    undefined,
  );
}

// The highest rank stored per user, or null while the table does not exist.
export async function knownRanks(userIds: string[]): Promise<Map<string, number> | null> {
  if (userIds.length === 0) return new Map();
  const rows = await orMissing(
    getDb()
      .select({ userId: notifications.userId, data: notifications.data })
      .from(notifications)
      .where(and(inArray(notifications.userId, userIds), eq(notifications.type, "passport"))),
    null,
  );
  if (rows === null) return null;
  const out = new Map<string, number>();
  for (const { userId, data } of rows) {
    if (data.level !== undefined) out.set(userId, Math.max(data.level, out.get(userId) ?? 0));
  }
  return out;
}

// Ranks stay (there are ten): without them an old rank would be news again.
const noRank = sql`${notifications.data} ->> 'level' is null`;

export async function cleanUpNotifications(now = new Date()): Promise<void> {
  const db = getDb();
  const cutoff = new Date(now.getTime() - KEEP_READ_DAYS * 86_400_000);
  await orMissing(
    (async () => {
      await db
        .delete(notifications)
        .where(and(isNotNull(notifications.readAt), lt(notifications.createdAt, cutoff), noRank));
      await db.execute(sql`
        delete from "notifications" where ("user_id", "key") in (
          select "user_id", "key" from (
            select "user_id", "key", row_number() over (partition by "user_id" order by "created_at" desc, "key" desc) as place
            from "notifications" where "data" ->> 'level' is null
          ) ranked where place > ${MAX_PER_PERSON}
        )`);
    })(),
    undefined,
  );
}
