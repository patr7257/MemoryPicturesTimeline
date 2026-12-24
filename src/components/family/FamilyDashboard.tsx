// The top of a family's page, for everyone in it: how full the plan is, and a few
// figures. What is shown to whom: family-dashboard.ts.
import type { Route } from "next";
import Link from "next/link";

import { Tile, Tiles } from "@/components/admin/parts";
import { WebOnly } from "@/components/subscriptions/WebOnly";
import type { FamilyDashboard as Dashboard, LimitCard } from "@/lib/family-dashboard";
import { subscriptionAddress } from "@/lib/subscription-tabs";

import { Bar } from "./FamilyStorage";
import { UpgradeLink } from "./UpgradeLink";

export function FamilyDashboard({ familyId, view }: { familyId: string; view: Dashboard }) {
  const { storage } = view;
  return (
    <section aria-labelledby="family-plan" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 border border-border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <h3 id="family-plan" className="font-hand text-3xl leading-none">
            {view.plan} plan
          </h3>
          {view.seeAll && (
            <WebOnly>
              <Link
                href={subscriptionAddress("family") as Route}
                className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
              >
                See all subscriptions
              </Link>
            </WebOnly>
          )}
        </div>
        {storage && (
          <>
            <p className="flex flex-wrap items-baseline justify-between gap-x-3 tabular-nums">
              <span className="text-2xl font-bold">
                {storage.text}
                {storage.bar && <span className="text-base font-normal text-muted-foreground"> used for photos</span>}
              </span>
              {storage.bar && <span className="text-sm text-muted-foreground">{storage.bar.percentText}</span>}
            </p>
            <Limit familyId={familyId} card={storage} thick />
          </>
        )}
        {view.managedBy && <p className="text-sm text-pretty text-muted-foreground">{view.managedBy}</p>}
      </div>

      <Tiles className="lg:grid-cols-2">
        {view.limits.map((c) => (
          <Tile key={c.kind} label={c.label} value={c.text}>
            <Limit familyId={familyId} card={c} />
          </Tile>
        ))}
      </Tiles>
      <Tiles className="grid-cols-2 sm:grid-cols-4">
        {view.figures.map((c) => (
          <Tile key={c.label} {...c} />
        ))}
      </Tiles>
      {view.hidden && <p className="text-sm text-pretty text-muted-foreground">{view.hidden}</p>}
    </section>
  );
}

// The bar of one limit, what it means, and the way to more.
function Limit({
  familyId,
  card: { kind, label, text, bar, note, upgrade },
  thick = false,
}: {
  familyId: string;
  card: LimitCard;
  thick?: boolean;
}) {
  return (
    <>
      {bar && (
        <Bar
          name={`${label} used`}
          text={`${text}, ${bar.percentText}`}
          percent={bar.percent}
          level={bar.level}
          any={bar.any}
          className={thick ? "h-3" : undefined}
        />
      )}
      {note && (
        <p className={bar?.level === "full" ? "text-sm text-pretty text-destructive" : "text-sm text-pretty text-foreground"}>{note}</p>
      )}
      {upgrade && (
        <WebOnly>
          <UpgradeLink kind={kind} familyId={familyId} />
        </WebOnly>
      )}
    </>
  );
}
