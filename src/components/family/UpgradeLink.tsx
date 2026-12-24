import { FamilyUpgradeButton } from "@/components/upgrade/useUpgrade";
import type { LimitKind } from "@/lib/family-dashboard";

const FOR: Record<LimitKind, string> = { storage: "room for photos", people: "family members", vacations: "vacations" };

// The one "Upgrade" of a family's page, on the card that is running out: opens the
// upgrade popup. Only for who manages the family, never in the iPhone app
// (family-dashboard.ts decides).
export function UpgradeLink({ kind, familyId }: { kind: LimitKind; familyId: string }) {
  return (
    <FamilyUpgradeButton
      limit={{ kind, familyId }}
      label={`Upgrade for more ${FOR[kind]}`}
      className="mt-auto self-start px-5 pointer-fine:h-9"
    >
      Upgrade
    </FamilyUpgradeButton>
  );
}
