import type { Route } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import type { LimitKind } from "@/lib/family-dashboard";
import { subscriptionAddress } from "@/lib/subscription-tabs";

const FOR: Record<LimitKind, string> = { storage: "room for photos", people: "family members", vacations: "vacations" };

// The one "Upgrade" of a family's page, on the card that is running out. The
// upgrade popup takes its place here. Only for who manages the family, never in
// the iPhone app (family-dashboard.ts decides).
export function UpgradeLink({ kind }: { kind: LimitKind }) {
  return (
    <Link
      href={subscriptionAddress("family") as Route}
      aria-label={`Upgrade for more ${FOR[kind]}`}
      className={buttonVariants({ className: "mt-auto h-11 self-start px-5 text-sm pointer-fine:h-9" })}
    >
      Upgrade
    </Link>
  );
}
