import { Pencil } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { loginState, type MemberStatus } from "@/lib/members";

// One person on a family's page, for whoever manages it: who they are and
// whether they can log in. Everything that changes something is in the children,
// behind the pencil.
export function MemberRow({
  name,
  dot,
  role,
  isSelf,
  logins,
  action,
  open,
  onToggle,
  children,
}: {
  name: string;
  dot: React.ReactNode;
  // Null for a plain member.
  role: string | null;
  isSelf: boolean;
  logins: readonly { email: string; status: MemberStatus }[];
  // What is still to do for this person: "Send again" for an invitation.
  action?: React.ReactNode;
  open: boolean;
  // Null when there is nothing this viewer may change.
  onToggle: (() => void) | null;
  children?: React.ReactNode;
}) {
  const state = loginState(logins.map((l) => l.status));
  return (
    <li className="flex flex-col gap-3 border bg-card p-3">
      <div className="flex min-h-11 flex-wrap items-center gap-2 sm:flex-nowrap">
        {dot}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="font-hand min-w-0 text-xl break-words">{name}</h3>
            {isSelf && <Badge variant="outline">You</Badge>}
            {role && <Badge>{role}</Badge>}
            <Badge variant={state === "Active" ? "secondary" : "outline"}>{state}</Badge>
          </div>
          {logins.map((l) => (
            <p key={l.email} className="text-sm break-all text-muted-foreground">
              {l.email}
              {logins.length > 1 && ` (${loginState([l.status])})`}
            </p>
          ))}
        </div>
        {action && <div className="order-last flex w-full flex-wrap gap-2 sm:order-none sm:w-auto">{action}</div>}
        {onToggle && (
          <Button
            variant="ghost"
            className="size-11 shrink-0 pointer-fine:size-8"
            aria-expanded={open}
            aria-label={`Edit ${name}`}
            onClick={onToggle}
          >
            <Pencil />
          </Button>
        )}
      </div>
      {children}
    </li>
  );
}
