import type { Metadata } from "next";
import { inArray } from "drizzle-orm";
import { headers } from "next/headers";
import Link from "next/link";

import { FamilyStorage } from "@/components/family/FamilyStorage";
import { SettingsCard, SettingsPage, SettingsRow } from "@/components/settings/parts";
import { getDb } from "@/db";
import { families as familiesTable } from "@/db/schema";
import { getViewer } from "@/lib/access";
import { isAppUserAgent } from "@/lib/app-shell";
import { loadFamilyStorage } from "@/lib/family-storage-queries";
import { familyStorageViews } from "@/lib/family-storage";
import { vacationCountLines } from "@/lib/own-family-queries";
import { planOf } from "@/lib/plans";

export const metadata: Metadata = { title: "Subscription" };

export default async function SubscriptionPage() {
  const viewer = await getViewer();
  const ids = viewer.familyIds;
  const [rows, storage, counts, ua] = await Promise.all([
    ids.length > 0
      ? getDb()
          .select({ id: familiesTable.id, name: familiesTable.name, plan: familiesTable.plan })
          .from(familiesTable)
          .where(inArray(familiesTable.id, ids))
          .orderBy(familiesTable.name)
      : [],
    familyStorageViews(ids, loadFamilyStorage),
    vacationCountLines(ids),
    headers().then((h) => h.get("user-agent") ?? ""),
  ]);

  return (
    <SettingsPage title="Subscription" intro="What your families and you have today.">
      <section aria-labelledby="family-plan">
        <h3 id="family-plan" className="mb-3 text-lg font-bold">
          Room for photos
        </h3>
        {rows.length === 0 ? (
          <p>You are not in a family yet.</p>
        ) : (
          <SettingsCard>
            {rows.map((f) => (
              <SettingsRow key={f.id} label={f.name}>
                <p className="mb-1 text-foreground">{planOf(f.plan).name}</p>
                {counts[f.id] ? <p className="text-sm tabular-nums">{counts[f.id]}</p> : <FamilyStorage info={storage[f.id]} />}
              </SettingsRow>
            ))}
          </SettingsCard>
        )}
      </section>
      <section aria-labelledby="own-plan">
        <h3 id="own-plan" className="mb-3 text-lg font-bold">
          Your extras
        </h3>
        <SettingsCard>
          <SettingsRow label="Everything is open">Countries, reminders and all slideshows are available to you.</SettingsRow>
        </SettingsCard>
      </section>
      {/* The iPhone app may not lead to prices (App Store guideline 3.1.3(f)). */}
      {isAppUserAgent(ua) ? null : (
        <Link href="/subscriptions" className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          See all subscriptions
        </Link>
      )}
    </SettingsPage>
  );
}
