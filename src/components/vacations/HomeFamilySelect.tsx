import { NO_FAMILY, NO_FAMILY_ADMIN } from "@/lib/home-family";

export const SELECT_CLASS =
  "border-input bg-transparent h-11 w-full rounded-md border px-3 text-base md:h-8 md:text-xs";

// A new vacation is stored with the active family, so there is nothing to
// choose; this only says why somebody without a family cannot make one.
export function NoFamilyNote({ families, isSuperAdmin }: { families: readonly unknown[] | undefined; isSuperAdmin?: boolean }) {
  if (families && families.length > 0) return null;
  return (
    <p role="alert" className="text-sm text-destructive">
      {isSuperAdmin ? NO_FAMILY_ADMIN : NO_FAMILY}
    </p>
  );
}
