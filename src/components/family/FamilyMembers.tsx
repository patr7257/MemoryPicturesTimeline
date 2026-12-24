"use client";

// The people of a family for who manages it: the heading with "Invite" beside it,
// the form it opens in place, and a row for each.
import { useEffect, useRef } from "react";
import { UserPlus } from "lucide-react";

import { Button } from "@/components/ui/button";

export function FamilyMembers({
  invite,
  onInvite,
  form,
  children,
}: {
  // Null while the form is closed. Another number brings an open form back into
  // view: "Invite Bo" in a row, with the form already open.
  invite: number | null;
  onInvite: (open: boolean) => void;
  form: React.ReactNode;
  // The rows.
  children: React.ReactNode;
}) {
  const button = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (invite !== null) {
      panel.current?.scrollIntoView({ block: "start" });
      // The first thing to type, past the choice of who.
      panel.current?.querySelector<HTMLElement>("input:not([type=radio], [type=checkbox])")?.focus({ preventScroll: true });
    } else if (wasOpen.current) {
      button.current?.querySelector("button")?.focus({ preventScroll: true });
    }
    wasOpen.current = invite !== null;
  }, [invite]);

  return (
    <section aria-labelledby="family-members" className="flex flex-col gap-3 text-sm">
      <div ref={button} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="family-members" className="font-hand text-3xl leading-none">
          Family members
        </h2>
        <Button
          variant={invite === null ? "default" : "outline"}
          className="h-11 px-4 text-sm pointer-fine:h-9"
          onClick={() => onInvite(invite === null)}
        >
          {invite === null && <UserPlus data-icon="inline-start" />}
          {invite === null ? "Invite" : "Close"}
        </Button>
      </div>
      {invite !== null && (
        <div ref={panel} className="scroll-mt-24">
          {form}
        </div>
      )}
      {children}
    </section>
  );
}
