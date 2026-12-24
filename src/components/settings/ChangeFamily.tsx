"use client";

import { PickSheet } from "@/components/filter/PickSheet";

import { useFamilySwitch } from "./useFamilySwitch";

// The one list that changes the active family: the chevron in the avatar menu,
// and the field on My family.
export function ChangeFamily({
  families,
  familyId,
  onSwitch,
  ...look
}: {
  families: { id: string; name: string }[];
  // The family that is ticked.
  familyId: string | null;
  onSwitch?: () => void;
  label: string;
  name?: string;
  iconOnly?: boolean;
  align?: "start" | "end";
  className?: string;
}) {
  const { pending, change } = useFamilySwitch(families, familyId);
  return (
    <PickSheet
      title="Change family"
      options={families.map((f) => ({ id: f.id, label: f.name }))}
      value={familyId ? [familyId] : []}
      onPick={([id]) => {
        if (!id || pending) return;
        change(id);
        onSwitch?.();
      }}
      {...look}
    />
  );
}
