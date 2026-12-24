import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

// Tag targets for "who was on this trip". A person MAY be linked to a login
// (userId) but does not have to be: family members who never log in are still
// taggable.
export const people = pgTable("people", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  // A palette key from src/lib/person-colors.ts; null means "use the fallback".
  // People who share a family have different ones (src/lib/color-queries.ts).
  color: text("color"),
  // Added by a family that runs itself (public sign-up). A super admin sees
  // such a person only through a family they share (access-policy.ts).
  selfRun: boolean("self_run").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// The letters a person chose for their avatar. No row means the default from the
// name. A table of its own and not a column on people: until its migration has
// run, only this read fails, and it is made to (src/lib/profile-queries.ts).
export const personInitials = pgTable("person_initials", {
  personId: uuid("person_id")
    .primaryKey()
    .references(() => people.id, { onDelete: "cascade" }),
  initials: text("initials").notNull(),
});

// A named group of people. Members see the people who share a family with them.
export const families = pgTable(
  "families",
  {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  // A plan id from src/lib/plans.ts. It decides how much the family may store.
  plan: text("plan").notNull().default("free"),
  // True for a family made through public sign-up: its own admins run it
  // (family_people.role) and a super admin sees only its numbers on /admin.
  selfRun: boolean("self_run").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  // Two strangers may both be "Jensen"; the families super admins run may not.
  (t) => [uniqueIndex("families_name_managed_unique").on(t.name).where(sql`not ${t.selfRun}`)],
);

// One row means "this person belongs to this family". A person may be in several.
export const familyPeople = pgTable(
  "family_people",
  {
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    // "admin" or "member". Only read for a family that runs itself.
    role: text("role").notNull().default("member"),
  },
  (t) => [primaryKey({ columns: [t.familyId, t.personId] })],
);

export const trips = pgTable("trips", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  title: text("title").notNull(),
  description: text("description"),
  // startDate drives year grouping and ordering on the timeline.
  startDate: date("start_date").notNull(),
  endDate: date("end_date"),
  locationName: text("location_name"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  // Intentionally no FK (circular ref with photos); resolved in queries with
  // a fallback to the trip's first photo by takenAt.
  coverPhotoId: uuid("cover_photo_id"),
  // The member who created the trip: always sees it and may manage it
  // (src/lib/access-policy.ts). Null only when that login was removed.
  createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
  // The home family: its storage holds this vacation's photos. It never
  // decides who sees the vacation. Null only for a vacation not placed yet.
  familyId: uuid("family_id").references(() => families.id, { onDelete: "restrict" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const photos = pgTable("photos", {
  // Generated server-side at presign time; the client carries it through the
  // upload flow so finalize is idempotent.
  id: uuid("id").primaryKey(),
  // Null while the photo waits in Unsorted (uploaded with "Sort later"): then
  // only its uploader and super admins can see it (findVisiblePhoto).
  tripId: uuid("trip_id").references(() => trips.id, { onDelete: "cascade" }),
  // UNIQUE makes finalize idempotent: retry after a half-done finalize hits
  // the conflict and returns the existing row.
  r2KeyOriginal: text("r2_key_original").notNull().unique(),
  r2Key400: text("r2_key_400").notNull(),
  r2Key1200: text("r2_key_1200").notNull(),
  // True pixel size of the original (from sharp, server-trusted); the album
  // layout needs real aspect ratios.
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  blurhash: text("blurhash"),
  takenAt: timestamp("taken_at"),
  // "Sort later" uploads only: the phone's clock when the album page was
  // photographed. Orders the pages as they were shot; never a taken date.
  scannedAt: timestamp("scanned_at"),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  city: text("city"),
  country: text("country"),
  // True when lat/lng/city/country were copied from a photo taken the same
  // day (src/lib/infer-location.mjs), not read from GPS or set by hand.
  locationInferred: boolean("location_inferred").notNull().default(false),
  // Short description written by the uploader or a super admin.
  caption: text("caption"),
  // Stored size: the original plus both resized copies. Null until measured
  // (pnpm backfill:photo-bytes).
  bytes: bigint("bytes", { mode: "number" }),
  uploaderId: text("uploader_id")
    .notNull()
    .references(() => user.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const tripPeople = pgTable(
  "trip_people",
  {
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.personId] })],
);

// One row means "this trip is shared with this person": they see it as if
// tagged, but may not share it on. sharedBy is who shared it (never shown).
export const tripShares = pgTable(
  "trip_shares",
  {
    tripId: uuid("trip_id")
      .notNull()
      .references(() => trips.id, { onDelete: "cascade" }),
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    sharedBy: text("shared_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.tripId, t.personId] })],
);

// The in-app login allowlist. A row means "this email may sign in" and ties
// that login to exactly one person, which is what trip visibility is derived
// from (a member sees the trips their person is tagged on). Emails are stored
// lowercase. role is "member" or "super_admin"; SUPER_ADMIN_EMAILS in the env
// bootstraps super admins that have no row here. (people.userId predates this
// table and is unused.)
export const members = pgTable("members", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  personId: uuid("person_id")
    .notNull()
    .references(() => people.id, { onDelete: "restrict" }),
  role: text("role").notNull().default("member"),
  invitedBy: text("invited_by").references(() => user.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// A sign-up waiting for its mail link to be opened (src/lib/signup-server.ts).
// One per email, lowercase; the row goes when the family is created.
export const signupRequests = pgTable("signup_requests", {
  email: text("email").primaryKey(),
  personName: text("person_name").notNull(),
  familyName: text("family_name").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Notes on a trip (photoId null) or on one photo of that trip. tripId is
// always set so visibility checks need only the trip.
export const comments = pgTable("comments", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  tripId: uuid("trip_id")
    .notNull()
    .references(() => trips.id, { onDelete: "cascade" }),
  photoId: uuid("photo_id").references(() => photos.id, { onDelete: "cascade" }),
  authorId: text("author_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// One row per device/browser. Upsert by endpoint re-keys user_id so a shared
// device follows whoever signed in last.
export const pushSubscriptions = pgTable("push_subscriptions", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  endpoint: text("endpoint").notNull().unique(),
  p256dh: text("p256dh").notNull(),
  auth: text("auth").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// One row per user and notification type. A missing row means the registry
// default (src/lib/push/registry.ts); reads never insert.
export const notificationPrefs = pgTable(
  "notification_prefs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    enabled: boolean("enabled").notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.type] })],
);

// What the bell lists (src/lib/notifications). A row holds ids and never a text:
// title and body are built on read, for a viewer who may still see the thing. The
// key (src/lib/notifications/key.ts) names the event, so telling it twice is one row.
export const notifications = pgTable(
  "notifications",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    // A key of NOTIFICATION_TYPES (src/lib/push/registry.ts).
    type: text("type").notNull(),
    tripId: uuid("trip_id").references(() => trips.id, { onDelete: "cascade" }),
    familyId: uuid("family_id").references(() => families.id, { onDelete: "cascade" }),
    // Who did it, where the text names them.
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    data: jsonb("data").$type<NotificationData>().notNull().default({}),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    readAt: timestamp("read_at"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.key] })],
);

export type NotificationData = {
  // The Copenhagen day it is about: photos and notes of one day are one message.
  day?: string;
  // The person was tagged, not only shown the vacation.
  tagged?: boolean;
  // Who joined the family.
  personIds?: string[];
  // A new stamp.
  countryKey?: string;
  // A rank reached. silent: only remembered, never listed.
  level?: number;
  silent?: boolean;
};

// Idempotency ledger for scheduled pushes. key = "<type>:<yyyy-mm-dd>"
// (Copenhagen day); the primary key makes a second run the same day a no-op.
export const pushDispatchLog = pgTable("push_dispatch_log", {
  key: text("key").primaryKey(),
  sentAt: timestamp("sent_at").defaultNow().notNull(),
});

// Using the app, for XP (src/lib/passport/events.ts). One row per thing that
// counts: the key makes a repeat a no-op, and day is the Copenhagen day. What a
// row is worth is decided on read.
export const xpEvents = pgTable(
  "xp_events",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    key: text("key").notNull(),
    day: date("day").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.kind, t.key] })],
);

// One row is one country for one person. status is "visited", "wishlist" or
// "dismissed" (validated in the server actions). note and non-visited rows are
// private to the person (src/lib/access-policy.ts).
export const personCountries = pgTable(
  "person_countries",
  {
    personId: uuid("person_id")
      .notNull()
      .references(() => people.id, { onDelete: "cascade" }),
    countryKey: text("country_key").notNull(),
    status: text("status").notNull(),
    year: integer("year"),
    note: text("note"),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [primaryKey({ columns: [t.personId, t.countryKey] })],
);
