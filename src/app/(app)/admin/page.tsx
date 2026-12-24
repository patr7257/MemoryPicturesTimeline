import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AdminTabs } from "@/components/admin/AdminTabs";
import { HomeFamilySelect } from "@/components/admin/HomeFamilySelect";
import { PlanSelect } from "@/components/admin/PlanSelect";
import { StorageBar } from "@/components/admin/StorageBar";
import { getViewer } from "@/lib/access";
import { getAdminOverview } from "@/lib/admin-queries";
import { formatDayCopenhagen, monthlyStorageCostDkk, toFamilyView } from "@/lib/admin-stats";
import { invitePersonId } from "@/lib/family-admin";
import { familyStorageViews } from "@/lib/family-storage";
import { loadFamilyStorage } from "@/lib/family-storage-queries";
import { getFamilyAdminData } from "@/lib/member-queries";
import { resolvePersonColors } from "@/lib/person-colors";
import { formatBytes, MAX_FAMILY_PEOPLE, PLANS, PLANS_VERIFIED, PRICING_ISSUE_URL, USD_TO_DKK } from "@/lib/plans";

const nf = new Intl.NumberFormat("en-GB");
const n = (v: number) => nf.format(v);

const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
const thNum = "px-3 py-2 text-right text-xs font-medium text-muted-foreground";
const td = "px-3 py-2 align-top";
const tdNum = "px-3 py-2 align-top text-right tabular-nums";
const row = "h-12 border-b border-border hover:bg-muted/40";
const empty = "text-sm text-muted-foreground";

function cost(bytes: number): string {
  const dkk = monthlyStorageCostDkk(bytes, USD_TO_DKK);
  return dkk < 1 ? "less than 1 kr a month in R2" : `about ${n(Math.round(dkk))} kr a month in R2`;
}

export const metadata: Metadata = { title: "Admin" };

// /admin?invite=<personId>#people opens the invite form for that person.
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string | string[]; family?: string | string[] }>;
}) {
  const viewer = await getViewer();
  const data = await getAdminOverview(viewer);
  if (!data) notFound();
  const [{ invite, family }, managed] = await Promise.all([searchParams, getFamilyAdminData()]);
  const storage = await familyStorageViews(managed.families.map((f) => f.id), loadFamilyStorage);
  const invited = invitePersonId(
    invite,
    managed.people.map((p) => p.id),
  );

  const { totals, attention, activity } = data;
  const families = data.families.map(toFamilyView);
  const planOptions = Object.values(PLANS).map((p) => ({ id: p.id, name: p.name }));
  const pickable = data.families.map((f) => ({ id: f.id, name: f.name }));
  const flagged = families.filter((f) => f.full || f.overPeople);
  const nothing =
    attention.unplacedTrips.length === 0 &&
    attention.unplaced.photos === 0 &&
    attention.unmeasuredPhotos === 0 &&
    attention.unsorted.length === 0 &&
    attention.neverSignedIn.length === 0 &&
    flagged.length === 0;

  return (
    <main className="mx-auto max-w-6xl px-4 pt-6 pb-24 sm:px-6">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="font-hand text-4xl leading-none sm:text-5xl">Admin</h1>
        {!PLANS_VERIFIED && (
          <a href={PRICING_ISSUE_URL} className="text-sm text-muted-foreground underline underline-offset-2">
            Placeholder prices, not checked yet (issue 18)
          </a>
        )}
      </div>

      <AdminTabs
        families={managed.families}
        people={managed.people}
        logins={managed.logins}
        colors={resolvePersonColors(managed.people)}
        viewerEmail={viewer.email}
        storage={storage}
        invitePersonId={invited}
        aboutPeople={invited !== null || family !== undefined}
        overview={
          <>
            <section aria-labelledby="totals" className="mb-8">
              <h2 id="totals" className="mb-2 text-sm font-semibold">
                Totals
              </h2>
              <p className="text-sm tabular-nums">
                {n(totals.families)} families, {n(totals.people)} people, {n(totals.logins)} logins, {n(totals.vacations)}{" "}
                vacations, {n(totals.photos)} photos
              </p>
              <p className="mt-1 text-sm tabular-nums text-muted-foreground">
                {formatBytes(totals.bytes)} stored, {cost(totals.bytes)}, {n(data.pushSubscriptions)} push
                subscriptions
              </p>
            </section>

            <section aria-labelledby="usage" className="mb-8">
              <h2 id="usage" className="mb-2 text-sm font-semibold">
                Usage per family
              </h2>
              {families.length === 0 ? (
                <p className={empty}>
                  No families yet. Create one under{" "}
                  <a href="#families" className="underline underline-offset-2">
                    Families
                  </a>
                  .
                </p>
              ) : (
                <div className="overflow-x-auto border border-border">
                  <table className="w-full min-w-[56rem] border-collapse text-sm">
                    <thead className="border-b border-border">
                      <tr>
                        <th scope="col" className={th}>
                          Name
                        </th>
                        <th scope="col" className={th}>
                          Plan
                        </th>
                        <th scope="col" className={thNum}>
                          People
                        </th>
                        <th scope="col" className={thNum}>
                          Logins
                        </th>
                        <th scope="col" className={thNum}>
                          Vacations
                        </th>
                        <th scope="col" className={thNum}>
                          Photos
                        </th>
                        <th scope="col" className={th}>
                          Storage
                        </th>
                        <th scope="col" className={th}>
                          Last upload
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {families.map((f) => (
                        <tr key={f.id} className={row}>
                          <th scope="row" className={`${td} text-left font-medium`}>
                            {f.name}
                          </th>
                          <td className={td}>
                            <PlanSelect familyId={f.id} familyName={f.name} planId={f.planId} options={planOptions} />
                          </td>
                          <td className={f.overPeople ? `${tdNum} text-destructive` : tdNum}>
                            {f.people} / {MAX_FAMILY_PEOPLE}
                          </td>
                          <td className={tdNum}>{n(f.logins)}</td>
                          <td className={tdNum}>{n(f.vacations)}</td>
                          <td className={tdNum}>{n(f.photos)}</td>
                          <td className={td}>
                            <StorageBar
                              usedBytes={f.usedBytes}
                              limitBytes={f.limitBytes}
                              fraction={f.fraction}
                              overLimit={f.overLimit}
                            />
                            {f.unmeasured > 0 && (
                              <span className="text-xs text-muted-foreground">{n(f.unmeasured)} photos not measured</span>
                            )}
                          </td>
                          <td className={td}>{f.lastUploadAt ? formatDayCopenhagen(f.lastUploadAt) : "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section aria-labelledby="attention" className="mb-8">
              <h2 id="attention" className="mb-2 text-sm font-semibold">
                Needs attention
              </h2>
              {nothing ? (
                <p className={empty}>Nothing needs attention.</p>
              ) : (
                <ul className="flex flex-col gap-4 text-sm">
                  {attention.unplacedTrips.length > 0 && (
                    <li>
                      <p className="mb-1">
                        {n(attention.unplacedTrips.length)} vacations without a home family, holding {n(attention.unplaced.photos)} photos,{" "}
                        {formatBytes(attention.unplaced.bytes)}
                      </p>
                      <ul className="border border-border">
                        {attention.unplacedTrips.map((t) => (
                          <li key={t.id} className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0">
                            <span>
                              {t.title} <span className="text-muted-foreground">{formatDayCopenhagen(new Date(`${t.startDate}T12:00:00Z`))}</span>
                            </span>
                            <HomeFamilySelect tripId={t.id} tripTitle={t.title} families={pickable} />
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                  {attention.unmeasuredPhotos > 0 && (
                    <li>
                      {n(attention.unmeasuredPhotos)} photos without a measured size{" "}
                      <span className="text-muted-foreground">(run pnpm backfill:photo-bytes)</span>
                    </li>
                  )}
                  {attention.unsorted.length > 0 && (
                    <li>
                      <p className="mb-1">Unsorted photos, by uploader</p>
                      <ul className="border border-border">
                        {attention.unsorted.map((u) => (
                          <li key={u.uploaderId} className="flex min-h-10 items-center justify-between gap-2 border-b border-border px-3 py-2 tabular-nums last:border-b-0">
                            <span>{u.name}</span>
                            <span>
                              {n(u.photos)} photos, {formatBytes(u.bytes)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                  {flagged.length > 0 && (
                    <li>
                      <p className="mb-1">Families over a limit</p>
                      <ul className="border border-border">
                        {flagged.map((f) => (
                          <li key={f.id} className="min-h-10 border-b border-border px-3 py-2 last:border-b-0">
                            {f.name}:{" "}
                            {[
                              f.overLimit ? "above its storage limit" : f.full ? "at its storage limit" : null,
                              f.overPeople ? `${f.people} people, above ${MAX_FAMILY_PEOPLE}` : null,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                  {attention.neverSignedIn.length > 0 && (
                    <li>
                      <p className="mb-1">
                        {n(attention.neverSignedIn.length)} members with no sign-in on record{" "}
                        <span className="text-muted-foreground">(old sessions are removed, so this can include past users)</span>
                      </p>
                      <ul className="border border-border">
                        {attention.neverSignedIn.map((m) => (
                          <li key={m.email} className="flex min-h-10 items-center justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0">
                            <span>{m.person}</span>
                            <span className="text-muted-foreground">{m.email}</span>
                          </li>
                        ))}
                      </ul>
                    </li>
                  )}
                </ul>
              )}
            </section>

            <section aria-labelledby="activity">
              <h2 id="activity" className="mb-2 text-sm font-semibold">
                Activity, last 12 weeks
              </h2>
              <div className="overflow-x-auto border border-border">
                <table className="w-full min-w-[32rem] border-collapse text-sm">
                  <thead className="border-b border-border">
                    <tr>
                      <th scope="col" className={th}>
                        Week starting
                      </th>
                      <th scope="col" className={thNum}>
                        Photos added
                      </th>
                      <th scope="col" className={thNum}>
                        Vacations created
                      </th>
                      <th scope="col" className={thNum}>
                        Notes
                      </th>
                      <th scope="col" className={thNum}>
                        People who signed in
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...activity].reverse().map((w) => (
                      <tr key={w.week} className="h-10 border-b border-border hover:bg-muted/40">
                        <th scope="row" className={`${td} text-left font-normal`}>
                          {formatDayCopenhagen(new Date(`${w.week}T12:00:00Z`))}
                        </th>
                        <td className={tdNum}>{n(w.photos)}</td>
                        <td className={tdNum}>{n(w.vacations)}</td>
                        <td className={tdNum}>{n(w.notes)}</td>
                        <td className={tdNum}>{n(w.signedIn)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        }
      />
    </main>
  );
}
