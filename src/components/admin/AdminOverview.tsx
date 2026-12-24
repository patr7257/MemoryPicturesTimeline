// The Overview tab of /admin: how full, how fast, when to act, what it costs and
// who uses the most. Reads nothing itself; the numbers come from admin-queries.ts
// and the arithmetic from capacity.ts.
import { TriangleAlert } from "lucide-react";

import { HomeFamilySelect } from "@/components/admin/HomeFamilySelect";
import { MonthChart } from "@/components/admin/MonthChart";
import { PlanSelect } from "@/components/admin/PlanSelect";
import { Meter, n, Panel, percentText, Section, td, tdNum, th, thNum, Tile, Tiles } from "@/components/admin/parts";
import type { AdminOverview as Data } from "@/lib/admin-queries";
import { byFullness, formatDayCopenhagen, toFamilyView } from "@/lib/admin-stats";
import {
  addMonths,
  axisTicks,
  capacityWarnings,
  formatCost,
  FREE_STORAGE_BYTES,
  lastMonths,
  monthlyPace,
  monthLabel,
  monthOf,
  project,
  promisedBytes,
  r2MonthlyUsd,
  r2Rate,
  shortMonth,
  WARN_FRACTION,
  whenReached,
  type Reach,
} from "@/lib/capacity";
import {
  DATABASE_LIMIT_BYTES,
  formatBytes,
  GB,
  PLANS,
  R2_FREE,
  R2_RATES,
  R2_WRITES_PER_PHOTO,
  SERVICE_PRICES_CHECKED,
} from "@/lib/plans";

const MONTHS = 12;
const AHEAD = [3, 6, 12];
const MB = GB / 1024;

const day = (isoDay: string) => formatDayCopenhagen(new Date(`${isoDay}T12:00:00Z`));
const byteTicks = (max: number) => axisTicks(max, max >= GB ? GB : MB).map((value) => ({ value, text: value === 0 ? "0" : formatBytes(value) }));

function reachText(reach: Reach): { value: string; note: string } {
  switch (reach.state) {
    case "passed":
      return { value: "Used up", note: "Everything above it is billed every month." };
    case "month":
      return { value: monthLabel(reach.month), note: "If uploads go on as in the last full months." };
    case "far":
      return { value: "Not in sight", note: "More than ten years away at the current pace." };
    case "unknown":
      return { value: "Too early to say", note: "It takes two full months of uploads to estimate." };
  }
}

// "7 / 10", with the same warning sign as the storage beside it.
function CountCell({ used, max }: { used: number; max: number }) {
  return (
    <td className={used > max ? `${tdNum} text-destructive` : tdNum}>
      <span className="inline-flex items-center gap-1.5">
        {used >= max * WARN_FRACTION && <TriangleAlert aria-label="Almost full" role="img" className="size-4 shrink-0 text-destructive" />}
        {n(used)} / {n(max)}
      </span>
    </td>
  );
}

export function AdminOverview({ data, now }: { data: Data; now: Date }) {
  const { counts, tidy } = data;
  const thisMonth = monthOf(now);
  const families = byFullness(data.families.map((f) => toFamilyView(f)));
  const warnings = capacityWarnings({ totalBytes: counts.bytes, databaseBytes: counts.databaseBytes, families });
  const crowded = families.flatMap((f) => [
    ...(f.overPeople ? [{ key: `people:${f.id}`, name: f.name, has: `${f.people} people`, max: f.maxPeople }] : []),
    ...(f.overVacations ? [{ key: `vacations:${f.id}`, name: f.name, has: `${n(f.vacations)} vacations`, max: f.maxVacations }] : []),
  ]);

  const months = lastMonths(data.months, now, MONTHS);
  const pace = monthlyPace(data.months, now);
  const reach = reachText(whenReached(counts.bytes, FREE_STORAGE_BYTES, pace, now));
  const future = pace ? project(counts.bytes, counts.photos, pace, now, Array.from({ length: MONTHS }, (_, i) => i + 1)) : [];
  const promised = promisedBytes(families.map((f) => f.planId));
  // At next year's price: the plans are a promise for later.
  const promisedUsd = r2MonthlyUsd(promised, addMonths(thisMonth, MONTHS));

  const point = (month: string) => ({ month, tick: shortMonth(month), label: monthLabel(month) });
  const stored = [
    ...months.map((m) => ({ ...point(m.month), value: m.totalBytes, text: formatBytes(m.totalBytes) })),
    ...future.map((p) => ({ ...point(p.month), value: p.bytes, text: formatBytes(p.bytes), projected: true })),
  ];
  const freeFraction = counts.bytes / FREE_STORAGE_BYTES;
  const databaseFraction = counts.databaseBytes / DATABASE_LIMIT_BYTES;
  const planOptions = Object.values(PLANS).map((p) => ({ id: p.id, name: p.name }));
  const pickable = data.families.map((f) => ({ id: f.id, name: f.name }));
  const nextRate = R2_RATES.find((r) => r.from > `${thisMonth}-01`);
  const writes = counts.photosThisMonth * R2_WRITES_PER_PHOTO;

  return (
    <div className="flex flex-col gap-10">
      <Section id="attention" title="Needs attention">
        {warnings.length === 0 && crowded.length === 0 ? (
          <p className="border border-border bg-card p-4">Nothing right now. Everything is below {percentText(WARN_FRACTION)}.</p>
        ) : (
          <ul className="flex flex-col border border-destructive bg-card">
            {[
              ...warnings,
              ...crowded.map((f) => ({
                key: f.key,
                title: `${f.name} has ${f.has}`,
                detail: `Its plan holds at most ${f.max}. Nothing is lost, but no more can be added until there are fewer.`,
              })),
            ].map((w) => (
              <li key={w.key} className="flex gap-3 border-b border-border p-4 last:border-b-0">
                <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="min-w-0">
                  <p className="font-bold">{w.title}</p>
                  <p className="text-sm text-pretty text-muted-foreground">{w.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section
        id="storage"
        title="Photo storage"
        intro="Photos live in Cloudflare R2, which is pay per use. There is nothing to buy in advance: the free part runs out, and after that each gigabyte costs a little every month."
      >
        <Panel>
          <p className="text-pretty">
            <span className="text-4xl font-bold sm:text-5xl">{formatBytes(counts.bytes)}</span>{" "}
            <span className="text-muted-foreground">
              of the free {formatBytes(FREE_STORAGE_BYTES)}, {percentText(freeFraction)}
            </span>
          </p>
          <Meter fraction={freeFraction} label="Free photo storage" className="mt-3 h-3" />
        </Panel>
        <Tiles>
          <Tile label="Free storage lasts until" value={reach.value} note={reach.note} />
          <Tile
            label="Growing by"
            value={pace ? formatBytes(Math.round(pace.bytesPerMonth)) : "Too early to say"}
            note={pace ? `A month, about ${n(Math.round(pace.photosPerMonth))} photos. Average of ${pace.months} full months.` : "It takes two full months of uploads."}
          />
          <Tile label="Storage costs now" value={formatCost(r2MonthlyUsd(counts.bytes, thisMonth))} note="A month." />
          <Tile
            label="If every family filled its plan"
            value={formatBytes(promised)}
            note={`${formatCost(promisedUsd)} a month. ${promised > 0 ? percentText(counts.bytes / promised) : "0%"} of it is used.`}
          />
        </Tiles>
        <p className="max-w-3xl text-sm text-pretty text-muted-foreground">
          The price is {r2Rate(thisMonth)} USD per GB a month
          {nextRate && `, and ${nextRate.usdPerGbMonth} USD from ${day(nextRate.from)}`}. Showing photos and downloads cost nothing extra up to{" "}
          {n(R2_FREE.classB)} reads a month; {n(R2_FREE.classA)} writes are free too, and this month&apos;s uploads took about {n(writes)}. Checked{" "}
          {day(SERVICE_PRICES_CHECKED)}.
        </p>
      </Section>

      <Section id="growth" title="Growth" intro="Counted from the photos that are in the app now, by the month they were uploaded.">
        <Panel title="Stored in total">
          <MonthChart
            kind="line"
            name={`Photo storage in total, the last ${MONTHS} months${pace ? ` and an estimate for the next ${MONTHS}` : ""}`}
            valueHead="Stored"
            points={stored}
            ticks={byteTicks(Math.max(FREE_STORAGE_BYTES, ...stored.map((p) => p.value)))}
            limit={{ value: FREE_STORAGE_BYTES, text: `Free up to ${formatBytes(FREE_STORAGE_BYTES)}` }}
          />
          {pace ? (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full max-w-xl border-collapse text-sm">
                <caption className="pb-1 text-left font-bold">If it goes on like this</caption>
                <thead className="border-b border-border">
                  <tr>
                    <th scope="col" className={th}>
                      In
                    </th>
                    <th scope="col" className={thNum}>
                      Stored
                    </th>
                    <th scope="col" className={thNum}>
                      Photos
                    </th>
                    <th scope="col" className={thNum}>
                      Cost a month
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {future
                    .filter((p) => AHEAD.includes(p.inMonths))
                    .map((p) => (
                      <tr key={p.month} className="border-b border-border">
                        <th scope="row" className={`${td} text-left font-normal`}>
                          {p.inMonths} months <span className="text-muted-foreground">({monthLabel(p.month)})</span>
                        </th>
                        <td className={tdNum}>{formatBytes(p.bytes)}</td>
                        <td className={tdNum}>{n(p.photos)}</td>
                        <td className={tdNum}>{formatCost(p.usd)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">No estimate yet: it takes two full months of uploads.</p>
          )}
        </Panel>
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <Panel title="Storage added each month">
            <MonthChart
              kind="columns"
              name={`Storage added each month, the last ${MONTHS} months`}
              valueHead="Added"
              points={months.map((m) => ({ ...point(m.month), value: m.bytes, text: formatBytes(m.bytes) }))}
              ticks={byteTicks(Math.max(...months.map((m) => m.bytes)))}
            />
          </Panel>
          <Panel title="Photos added each month">
            <MonthChart
              kind="columns"
              name={`Photos added each month, the last ${MONTHS} months`}
              valueHead="Photos"
              points={months.map((m) => ({ ...point(m.month), value: m.photos, text: `${n(m.photos)} photos` }))}
              ticks={axisTicks(Math.max(...months.map((m) => m.photos))).map((value) => ({ value, text: n(value) }))}
            />
          </Panel>
        </div>
      </Section>

      <Section id="usage" title="Families" intro="The fullest first. A full family can still see everything, but cannot upload.">
        {families.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No families yet. Create one under{" "}
            <a href="#families" className="underline underline-offset-2">
              Families
            </a>
            .
          </p>
        ) : (
          <div className="overflow-x-auto border border-border bg-card">
            <table className="w-full min-w-[64rem] border-collapse text-sm">
              <thead className="border-b border-border">
                <tr>
                  <th scope="col" className={th}>
                    Name
                  </th>
                  <th scope="col" className={th}>
                    Plan
                  </th>
                  <th scope="col" className={th}>
                    Storage
                  </th>
                  <th scope="col" className={thNum}>
                    Last 30 days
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
                    Last activity
                  </th>
                </tr>
              </thead>
              <tbody>
                {families.map((f) => {
                  const fraction = f.fraction ?? 0;
                  return (
                    <tr key={f.id} className="h-12 border-b border-border last:border-b-0 hover:bg-muted/40">
                      <th scope="row" className={`${td} text-left font-medium`}>
                        {f.name}
                      </th>
                      <td className={td}>
                        <PlanSelect familyId={f.id} familyName={f.name} planId={f.planId} options={planOptions} />
                      </td>
                      <td className={`${td} min-w-52`}>
                        <p className="flex items-center gap-1.5 tabular-nums">
                          {fraction >= WARN_FRACTION && <TriangleAlert aria-label="Almost full" role="img" className="size-4 shrink-0 text-destructive" />}
                          {formatBytes(f.usedBytes)} of {formatBytes(f.limitBytes ?? 0)}
                          <span className="ml-auto text-muted-foreground">{percentText(fraction)}</span>
                        </p>
                        <Meter fraction={fraction} label={`Storage of ${f.name}`} className="mt-1.5" />
                        {f.unmeasured > 0 && <p className="mt-1 text-xs text-muted-foreground">{n(f.unmeasured)} photos not measured</p>}
                      </td>
                      <td className={tdNum}>{f.growthBytes > 0 ? `+${formatBytes(f.growthBytes)}` : "0"}</td>
                      <CountCell used={f.people} max={f.maxPeople} />
                      <td className={tdNum}>{n(f.logins)}</td>
                      <CountCell used={f.vacations} max={f.maxVacations} />
                      <td className={tdNum}>{n(f.photos)}</td>
                      <td className={`${td} whitespace-nowrap`}>{f.lastActivityAt ? formatDayCopenhagen(f.lastActivityAt) : "None yet"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section id="database" title="Database" intro="Holds everything but the image files. Unlike the photos it has a hard limit: when it is full, nothing new can be saved.">
        <Panel>
          <p>
            <span className="text-2xl font-bold">{formatBytes(counts.databaseBytes)}</span>{" "}
            <span className="text-muted-foreground">
              of {formatBytes(DATABASE_LIMIT_BYTES)}, {percentText(databaseFraction)}
            </span>
          </p>
          <Meter fraction={databaseFraction} label="Database" className="mt-3" />
          <p className="mt-2 max-w-3xl text-sm text-pretty text-muted-foreground">
            {formatBytes(DATABASE_LIMIT_BYTES)} is the limit of Neon&apos;s Free plan, checked {day(SERVICE_PRICES_CHECKED)}. A paid Neon plan has none.
          </p>
          <h3 className="mt-5 font-bold">Largest tables</h3>
          <ul className="mt-1 max-w-xl text-sm">
            {data.tables.map((t) => (
              <li key={t.name} className="flex justify-between gap-4 border-b border-border py-1.5 last:border-b-0">
                <span className="min-w-0 truncate">{t.name}</span>
                <span className="tabular-nums">{formatBytes(t.bytes)}</span>
              </li>
            ))}
          </ul>
        </Panel>
      </Section>

      <Section id="use" title="Use of the app" intro="New means in the last 30 days.">
        <Tiles>
          <Tile label="Active in the last day" value={n(counts.activeDay)} note={`${n(counts.activeWeek)} in a week, ${n(counts.activeMonth)} in 30 days`} />
          <Tile label="Families" value={n(counts.families)} note={`${n(counts.newFamilies)} new, ${n(counts.newSignups)} of them by sign-up`} />
          <Tile label="People" value={n(counts.people)} note={`${n(counts.logins)} logins`} />
          <Tile label="Open invitations" value={n(counts.invitesOpen)} note={`${n(counts.signupsWaiting)} unfinished sign-ups`} />
          <Tile label="Vacations" value={n(counts.vacations)} note={`${n(counts.newVacations)} new`} />
          <Tile label="Photos" value={n(counts.photos)} note={`${n(counts.newPhotos)} new`} />
          <Tile
            label="Notes"
            value={n(counts.notes)}
            note={`${n(counts.newNotes)} new${data.xpEvents ? `. ${n(data.xpEvents.lastMonth)} XP events in 30 days.` : ""}`}
          />
          <Tile
            label="Passkeys"
            value={n(counts.passkeys)}
            note={`Of ${n(counts.passkeyUsers)} people. ${n(counts.pushSubscriptions)} devices get notifications.`}
          />
        </Tiles>
        <div className="overflow-x-auto border border-border bg-card">
          <table className="w-full min-w-[32rem] border-collapse text-sm">
            <caption className="px-3 pt-3 text-left font-bold">Week by week</caption>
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
              {[...data.activity].reverse().map((w) => (
                <tr key={w.week} className="h-10 border-b border-border last:border-b-0 hover:bg-muted/40">
                  <th scope="row" className={`${td} text-left font-normal`}>
                    {day(w.week)}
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
      </Section>

      <Section id="tidy" title="To tidy up">
        <ul className="flex flex-col gap-4 text-sm">
          {tidy.unplacedTrips.length > 0 && (
            <li>
              <p className="mb-1">
                {n(tidy.unplacedTrips.length)} vacations without a home family, holding {n(counts.unplacedPhotos)} photos, {formatBytes(counts.unplacedBytes)}
              </p>
              <ul className="border border-border bg-card">
                {tidy.unplacedTrips.map((t) => (
                  <li key={t.id} className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0">
                    <span>
                      {t.title} <span className="text-muted-foreground">{day(t.startDate)}</span>
                    </span>
                    <HomeFamilySelect tripId={t.id} tripTitle={t.title} families={pickable} />
                  </li>
                ))}
              </ul>
            </li>
          )}
          {counts.unmeasured > 0 && (
            <li>
              {n(counts.unmeasured)} photos without a measured size, so the storage above is too low{" "}
              <span className="text-muted-foreground">(run pnpm backfill:photo-bytes)</span>
            </li>
          )}
          {tidy.unsorted.length > 0 && (
            <li>
              <p className="mb-1">Unsorted photos, by uploader. They count for no family.</p>
              <ul className="border border-border bg-card">
                {tidy.unsorted.map((u) => (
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
          {tidy.neverSignedIn.length > 0 && (
            <li>
              <p className="mb-1">
                {n(tidy.neverSignedIn.length)} members with no sign-in on record{" "}
                <span className="text-muted-foreground">(old sessions are removed, so this can include past users)</span>
              </p>
              <ul className="border border-border bg-card">
                {tidy.neverSignedIn.map((m) => (
                  <li key={m.email} className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 last:border-b-0">
                    <span>{m.person}</span>
                    <span className="min-w-0 break-all text-muted-foreground">{m.email}</span>
                  </li>
                ))}
              </ul>
            </li>
          )}
          <li className="max-w-3xl text-pretty text-muted-foreground">
            Files in storage that no photo points at are not counted here. Run pnpm storage:audit to list them, when nobody is uploading.
          </li>
        </ul>
      </Section>
    </div>
  );
}
