// Tells people that something happened: one call where it happens. The bell gets a
// row and, for the types that are new with the bell, a push goes out. The older
// pushes (new vacation, new photos, on this day) are sent where they always were.
// Nothing here throws: what happened has already been saved.
import "server-only";

import { after } from "next/server";
import { eq, inArray, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { user } from "@/db/auth-schema";
import { families, familyPeople, members, people, photos, tripPeople, trips } from "@/db/schema";
import { getViewerOrNull, tripAudienceUserIds } from "@/lib/access";
import { countryByKey } from "@/lib/country-catalog";
import { familyLabel } from "@/lib/invite";
import { rankLevels } from "@/lib/passport/queries";
import { RANKS } from "@/lib/passport/ranks";
import { dayOf } from "@/lib/passport/time";
import {
  familyJoinedPayload,
  notesAddedPayload,
  rankPayload,
  stampPayload,
  tripSharedPayload,
  tripTaggedPayload,
} from "@/lib/push/copy";
import { broadcastPush } from "@/lib/push/send";
import { eventKey } from "./key";
import { rankStep, tell, type NotificationSink } from "./rules";
import { addNotifications, cleanUpNotifications, knownRanks } from "./store";

const sink: NotificationSink = {
  add: (userIds, event) => addNotifications(userIds, event),
  push: (type, payload, onlyUserIds) => broadcastPush(type, payload, { onlyUserIds }),
};

async function safely(what: string, run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (err) {
    console.error(`[notifications] ${what} failed`, err instanceof Error ? err.name : "error");
  }
}

const later = (what: string, run: () => Promise<unknown>) => after(() => safely(what, run));

// The logins of some people. A person without one has nobody to tell.
async function loginsOf(personIds: readonly string[]): Promise<{ personId: string; userId: string }[]> {
  if (personIds.length === 0) return [];
  return getDb()
    .select({ personId: members.personId, userId: user.id })
    .from(members)
    .innerJoin(user, sql`${members.email} = lower(${user.email})`)
    .where(inArray(members.personId, [...personIds]));
}

const titleOf = async (tripId: string): Promise<string | null> =>
  (await getDb().select({ title: trips.title }).from(trips).where(eq(trips.id, tripId)))[0]?.title ?? null;

// ---------- vacations ----------

// Only the row: createTrip sends the push.
export const announceCreated = (actorId: string, tripId: string) =>
  later("trip_created", async () =>
    tell(sink, await tripAudienceUserIds(tripId), { type: "trip_created", key: eventKey.vacation(tripId), actorId, tripId }),
  );

// personIds: those who were not on the vacation, or could not see it, before.
function announceAccess(actorId: string, tripId: string, personIds: readonly string[], tagged: boolean) {
  if (personIds.length === 0) return;
  later("trip_shared", async () => {
    const [logins, audience, tripTitle] = await Promise.all([loginsOf(personIds), tripAudienceUserIds(tripId), titleOf(tripId)]);
    if (tripTitle === null) return;
    await tell(
      sink,
      logins.map((l) => l.userId).filter((id) => audience.includes(id)),
      {
        type: "trip_shared",
        key: tagged ? eventKey.tagged(tripId) : eventKey.vacation(tripId),
        actorId,
        tripId,
        data: tagged ? { tagged } : {},
      },
      (tagged ? tripTaggedPayload : tripSharedPayload)({ tripId, tripTitle }),
    );
  });
}

export const announceShared = (actorId: string, tripId: string, personIds: readonly string[]) =>
  announceAccess(actorId, tripId, personIds, false);

export const announceTagged = (actorId: string, tripId: string, personIds: readonly string[]) =>
  announceAccess(actorId, tripId, personIds, true);

// Only the row: the route sends the push. at: when the newest photo came in.
export const recordPhotosAdded = (actorId: string, tripId: string, at: Date) =>
  safely("photos_added", async () => {
    const day = dayOf(at.getTime());
    await tell(sink, await tripAudienceUserIds(tripId), {
      type: "photos_added",
      key: eventKey.photos(tripId, actorId, day),
      actorId,
      tripId,
      data: { day },
      at,
      grows: true,
    });
  });

// To the people the vacation is about: whoever made it, was on it, or took the photo.
export const announceNote = (author: { userId: string; name: string }, tripId: string, photoId: string | null, at: Date) =>
  later("note_added", async () => {
    const db = getDb();
    const [[trip], tagged, [photo], audience] = await Promise.all([
      db.select({ title: trips.title, createdBy: trips.createdBy }).from(trips).where(eq(trips.id, tripId)),
      db.select({ personId: tripPeople.personId }).from(tripPeople).where(eq(tripPeople.tripId, tripId)),
      photoId === null
        ? Promise.resolve([])
        : db.select({ uploaderId: photos.uploaderId }).from(photos).where(eq(photos.id, photoId)),
      tripAudienceUserIds(tripId),
    ]);
    if (!trip) return;
    const logins = await loginsOf(tagged.map((t) => t.personId));
    const theirs = new Set([trip.createdBy, photo?.uploaderId, ...logins.map((l) => l.userId)]);
    const day = dayOf(at.getTime());
    const key = eventKey.notes(tripId, author.userId, day);
    await tell(
      sink,
      audience.filter((id) => theirs.has(id)),
      { type: "note_added", key, actorId: author.userId, tripId, data: { day }, at, grows: true },
      { id: key, ...notesAddedPayload({ authorName: author.name, count: 1, tripId, tripTitle: trip.title, photoId }) },
    );
  });

// ---------- family ----------

// May be called inside the transaction that adds them: it looks again afterwards,
// and tells nothing when they are not in the family then.
export function announceJoined(familyId: string, personIds: readonly string[]) {
  if (personIds.length === 0) return;
  later("family_joined", async () => {
    const [actor, rows] = await Promise.all([
      getViewerOrNull(),
      getDb()
        .select({ personId: people.id, name: people.name, family: families.name })
        .from(familyPeople)
        .innerJoin(people, eq(people.id, familyPeople.personId))
        .innerJoin(families, eq(families.id, familyPeople.familyId))
        .where(eq(familyPeople.familyId, familyId)),
    ]);
    const joined = rows.filter((r) => personIds.includes(r.personId));
    if (joined.length === 0) return;
    const others = rows.filter((r) => !personIds.includes(r.personId)).map((r) => r.personId);
    const ids = joined.map((r) => r.personId);
    const key = eventKey.joined(familyId, ids);
    await tell(
      sink,
      (await loginsOf(others)).map((l) => l.userId),
      { type: "family_joined", key, actorId: actor?.userId, familyId, data: { personIds: ids } },
      { id: key, ...familyJoinedPayload({ names: joined.map((r) => r.name), familyId, familyLabel: familyLabel(joined[0].family) }) },
    );
  });
}

// ---------- the passport: the app's own news, also for whoever caused it ----------

// Countries the app found in a vacation. A country marked by hand tells nothing.
export const recordStamps = (tripId: string, found: readonly { personId: string; countryKey: string }[]) =>
  safely("stamp", async () => {
    if (found.length === 0) return;
    const [trip] = await getDb().select({ startDate: trips.startDate }).from(trips).where(eq(trips.id, tripId));
    // The stamp of a vacation still to come waits for its first day.
    if (!trip || trip.startDate > dayOf(Date.now())) return;
    const logins = await loginsOf([...new Set(found.map((f) => f.personId))]);
    for (const countryKey of new Set(found.map((f) => f.countryKey))) {
      const country = countryByKey(countryKey);
      const mine = new Set(found.filter((f) => f.countryKey === countryKey).map((f) => f.personId));
      if (!country) continue;
      await tell(
        sink,
        logins.filter((l) => mine.has(l.personId)).map((l) => l.userId),
        { type: "passport", key: eventKey.stamp(countryKey), data: { countryKey } },
        stampPayload({ countryKey, countryName: country.name }),
      );
    }
  });

async function checkRanks(personIds: readonly string[]): Promise<void> {
  const logins = await loginsOf(personIds);
  const known = await knownRanks(logins.map((l) => l.userId));
  // Without the table every look would be the first one.
  if (known === null || logins.length === 0) return;
  const [levels, created] = await Promise.all([
    rankLevels([...new Set(logins.map((l) => l.personId))]),
    getDb()
      .select({ id: user.id, createdAt: user.createdAt })
      .from(user)
      .where(inArray(user.id, logins.map((l) => l.userId))),
  ]);
  const since = new Map(created.map((u) => [u.id, u.createdAt.getTime()]));
  for (const { userId, level } of levels) {
    const loginAge = Date.now() - (since.get(userId) ?? 0);
    const step = rankStep({ known: known.get(userId) ?? null, level, loginAge });
    const event = { type: "passport", key: eventKey.rank(level) } as const;
    if (step === "remember") await addNotifications([userId], { ...event, data: { level, silent: true } }, new Date());
    if (step === "tell") {
      const rankName = RANKS.find((r) => r.level === level)?.name ?? "";
      await tell(sink, [userId], { ...event, data: { level } }, rankPayload({ level, rankName }));
    }
  }
}

export const announceRank = (personId: string | null) => {
  if (personId !== null) later("rank", () => checkRanks([personId]));
};

// The people on a vacation all earn from new photos on it.
export const announceRanksOf = (tripId: string) =>
  later("rank", async () => {
    const rows = await getDb().select({ personId: tripPeople.personId }).from(tripPeople).where(eq(tripPeople.tripId, tripId));
    await checkRanks(rows.map((r) => r.personId));
  });

// ---------- the daily job ----------

// Only the rows: the route sends the push. Safe to repeat.
export const recordOnThisDay = (day: string, audienceByTrip: ReadonlyMap<string, readonly string[]>) =>
  safely("on_this_day", async () => {
    for (const [tripId, audience] of audienceByTrip) {
      await tell(sink, audience, { type: "on_this_day", key: eventKey.onThisDay(day, tripId), tripId, data: { day } });
    }
  });

export async function dailyUpkeep(): Promise<void> {
  await safely("clean-up", () => cleanUpNotifications());
  await safely("ranks", async () => {
    const rows = await getDb().selectDistinct({ personId: members.personId }).from(members);
    await checkRanks(rows.map((r) => r.personId));
  });
}
