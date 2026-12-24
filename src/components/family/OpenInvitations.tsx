"use client";

import { useTransition } from "react";

import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/action-result";
import { toast } from "@/lib/toast";

export type OpenInvitation = { id: string; name: string; email: string };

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

// The invited who have not logged in yet. Nothing when there are none.
export function OpenInvitations({ list, send }: { list: OpenInvitation[]; send: (id: string) => Promise<ActionResult> }) {
  if (list.length === 0) return null;
  return (
    <section aria-labelledby="open-invitations">
      <h3 id="open-invitations" className="font-hand text-2xl">
        Invitations not used yet
      </h3>
      <ul className="divide-y divide-border">
        {list.map((i) => (
          <li key={i.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold break-words">{i.name}</p>
              <p className="break-all text-muted-foreground">{i.email}</p>
            </div>
            <SendAgain name={i.name} email={i.email} send={() => send(i.id)} />
          </li>
        ))}
      </ul>
    </section>
  );
}
