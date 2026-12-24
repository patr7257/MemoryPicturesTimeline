"use client";

import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { toast } from "@/lib/toast";

// In the row of someone who is invited and has not logged in yet.
export function SendAgain({ name, email, send }: { name: string; email: string; send: () => Promise<ActionResult> }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      className="h-11 shrink-0 px-3 text-sm pointer-fine:h-9"
      disabled={pending}
      aria-label={`Send the invitation to ${name} again`}
      onClick={() =>
        start(async () => {
          const res = await send().catch(() => null);
          if (res?.ok) toast.success(`Invitation sent to ${email}`);
          else toast.error(res?.error ?? "Something went wrong. Try again.");
        })
      }
    >
      Send again
    </Button>
  );
}
