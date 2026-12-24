// Called by the daily cron route. Uses push_dispatch_log as its memory, with the
// key "capacity:<warning>".
import "server-only";

import { eq, lt, sql } from "drizzle-orm";

import { getDb } from "@/db";
import { pushDispatchLog } from "@/db/schema";
import { superAdminEmails } from "@/lib/access-policy";
import type { CapacityWarning } from "@/lib/capacity";
import { sendCapacityWarnings } from "@/lib/capacity-mail";
import { sendNoticeEmail } from "@/lib/email";
import { readCapacity } from "@/lib/usage-queries";

const keyOf = (w: CapacityWarning) => `capacity:${w.key}`;

// One statement, so two runs at the same moment cannot both have it: a new row,
// or for a weekly warning a row that is at least a week old.
async function claim(w: CapacityWarning): Promise<boolean> {
  const insert = getDb().insert(pushDispatchLog).values({ key: keyOf(w) });
  const rows = await (w.repeat === "once"
    ? insert.onConflictDoNothing()
    : insert.onConflictDoUpdate({
        target: pushDispatchLog.key,
        set: { sentAt: sql`now()` },
        setWhere: lt(pushDispatchLog.sentAt, sql`now() - interval '7 days'`),
      })
  ).returning({ key: pushDispatchLog.key });
  return rows.length > 0;
}

// Never throws: the reminders of the same cron run must go out whatever happens.
export async function mailCapacityWarnings(): Promise<void> {
  try {
    const to = superAdminEmails(process.env);
    const baseUrl = process.env.BETTER_AUTH_URL;
    if (to.length === 0 || !baseUrl) return;
    const n = await sendCapacityWarnings({
      read: readCapacity,
      claim,
      release: async (w) => {
        await getDb().delete(pushDispatchLog).where(eq(pushDispatchLog.key, keyOf(w)));
      },
      send: async (subject, text) => (await Promise.all(to.map((email) => sendNoticeEmail(email, subject, text)))).some(Boolean),
      adminUrl: new URL("/admin", baseUrl).toString(),
    });
    if (n > 0) console.info(`[capacity] mailed ${n} warnings`);
  } catch (err) {
    console.error("[capacity] warning mail failed:", err);
  }
}
