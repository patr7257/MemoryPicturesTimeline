"use client";

// The home family of a vacation: the family whose storage holds its photos.
// It never decides who can see the vacation. Used by the create forms; the
// edit form has its own select because it can also show a family read-only.
import { useId } from "react";

import { Label } from "@/components/ui/label";
import { NO_FAMILY, NO_FAMILY_ADMIN } from "@/lib/home-family";

export const SELECT_CLASS =
  "border-input bg-transparent h-11 w-full rounded-md border px-3 text-base md:h-8 md:text-xs";

// With exactly one family it starts preselected; otherwise nothing is chosen.
export function initialHomeFamilyId(families: readonly { id: string }[] | undefined): string {
  return families && families.length === 1 ? families[0].id : "";
}

export function HomeFamilySelect({
  families,
  value,
  onChange,
  disabled,
  isSuperAdmin,
}: {
  families: readonly { id: string; name: string }[] | undefined;
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  // A super admin with no families is told to create one, not to ask an admin.
  isSuperAdmin?: boolean;
}) {
  const uid = useId();
  if (!families || families.length === 0) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {isSuperAdmin ? NO_FAMILY_ADMIN : NO_FAMILY}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`${uid}-home`}>Home family</Label>
      <select
        id={`${uid}-home`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        className={SELECT_CLASS}
      >
        {value === "" && <option value="">Pick a family...</option>}
        {families.map((f) => (
          <option key={f.id} value={f.id}>
            {f.name}
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">Its storage holds this vacation&apos;s photos.</p>
    </div>
  );
}
