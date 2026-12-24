"use client";

// Opens the upgrade popup. A component calls the hook, renders `popup` once inside
// what it draws (so it nests in a dialog the component may be in), and then:
//
//   ask("countries_globe")           a locked feature was tapped
//   refused(res)                     a server action or route said no
//   openFamily({ kind, familyId })   what a larger family plan holds
//
// Each is false when there is nothing to open: go on as usual, or show the error.
// For a button of its own there is UpgradeButton (a feature) and FamilyUpgradeButton.
import { useRef, useState } from "react";

import { loadFamilyOffer } from "@/actions/upgrade";
import { Button } from "@/components/ui/button";
import type { FamilyLimit, UpgradeReason } from "@/lib/action-result";
import type { FeatureId } from "@/lib/features";
import { toast } from "@/lib/toast";
import type { UpgradeOffer } from "@/lib/upgrade";
import { cn } from "@/lib/utils";

import { PlanLock } from "./PlanLock";
import { UpgradeDialog } from "./UpgradeDialog";
import { useLocked, useLockedOffers } from "./UpgradeProvider";

export function useUpgrade() {
  const locked = useLockedOffers();
  const [offer, setOffer] = useState<UpgradeOffer | null>(null);
  // Several photos can be refused at the same moment: one popup.
  const loading = useRef(false);

  function ask(feature: FeatureId): boolean {
    const found = locked?.[feature];
    if (found) setOffer(found);
    return found !== undefined;
  }

  function openFamily(limit: FamilyLimit, error = "Could not load the plans. Try again."): boolean {
    // The example has no family of anyone's, and may not call the server.
    if (!locked) return false;
    if (loading.current) return true;
    loading.current = true;
    void loadFamilyOffer(limit)
      .catch(() => null)
      .then((found) => {
        loading.current = false;
        if (found) setOffer(found);
        else toast.error(error, { duration: Infinity, closeButton: true });
      });
    return true;
  }

  function refused(res: { error: string } & UpgradeReason): boolean {
    if (res.feature) return ask(res.feature);
    return res.limit ? openFamily(res.limit, res.error) : false;
  }

  return {
    isLocked: (feature: FeatureId) => locked?.[feature] !== undefined,
    ask,
    openFamily,
    refused,
    popup: offer && <UpgradeDialog offer={offer} onClose={() => setOffer(null)} />,
  };
}

// A locked feature as a button of its own, with the lock. Nothing when it is open.
export function UpgradeButton({ feature, className, children }: { feature: FeatureId; className?: string; children: React.ReactNode }) {
  const { ask, popup } = useUpgrade();
  if (!useLocked(feature)) return null;
  return (
    <>
      <Button type="button" variant="outline" onClick={() => ask(feature)} className={cn("h-11 gap-2 bg-card px-4 text-sm", className)}>
        <span className="min-w-0 truncate">{children}</span>
        <PlanLock feature={feature} />
      </Button>
      {popup}
    </>
  );
}

// Opens the family's popup: <FamilyUpgradeButton limit={{ kind: "storage", familyId }}>.
// kind: "people", "vacations", "storage", or "plan" for no limit in particular. Who
// may upgrade, and that the iPhone app shows no price, is decided on the server.
export function FamilyUpgradeButton({
  limit,
  label,
  className,
  children,
}: {
  limit: FamilyLimit;
  // For screen readers, where the words alone do not say what for.
  label?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { openFamily, popup } = useUpgrade();
  return (
    <>
      <Button type="button" aria-label={label} onClick={() => openFamily(limit)} className={cn("h-11 px-4 text-sm", className)}>
        {children}
      </Button>
      {popup}
    </>
  );
}
