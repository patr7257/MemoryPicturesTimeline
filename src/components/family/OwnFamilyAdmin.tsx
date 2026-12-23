"use client";

// What an admin of a family that runs itself sees on /family: everyone in it,
// who can log in, and the ways to add, invite, promote and remove. Every rule
// is checked again in src/actions/own-family.ts.
import { useState, useTransition } from "react";
import { toast } from "@/lib/toast";

import {
  addToOwnFamily,
  inviteInOwnFamily,
  removeFromOwnFamily,
  renameOwnFamily,
  setOwnFamilyRole,
} from "@/actions/own-family";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/action-result";
import type { OwnFamilyPerson } from "@/lib/own-family-queries";

import { PersonDot } from "./PersonDot";

const small = "h-11 px-3 text-sm pointer-fine:h-9";
const input = "h-11 text-base pointer-fine:h-10 md:text-sm";

function status(p: OwnFamilyPerson): string {
  const parts = [p.isAdmin ? "Admin" : null, p.isSelf ? "You" : null];
  if (!p.login) parts.push("No login");
  else if (p.login.status === "invited") parts.push("Invited, not logged in yet");
  return parts.filter(Boolean).join(", ");
}

export function OwnFamilyAdmin({
  familyId,
  familyName,
  people,
  colors,
}: {
  familyId: string;
  familyName: string;
  people: OwnFamilyPerson[];
  colors: Record<string, string>;
}) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [familyDraft, setFamilyDraft] = useState<string | null>(null);
  const [inviting, setInviting] = useState<{ id: string; email: string } | null>(null);
  const [removing, setRemoving] = useState<OwnFamilyPerson | null>(null);
  const [error, setError] = useState<string | null>(null);

  // done runs after a success; a refusal stays on the page as text.
  function run(action: () => Promise<ActionResult>, done: () => void) {
    setError(null);
    start(async () => {
      const res = await action();
      if (res.ok) done();
      else setError(res.error);
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await addToOwnFamily({ familyId, name, email });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.mailSent === false) toast.warning(`${name.trim()} is added, but the invitation could not be sent. Try Send again.`);
      else toast.success(res.mailSent ? `${name.trim()} is added and invited` : `${name.trim()} is added`);
      setName("");
      setEmail("");
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {familyDraft === null ? (
        <div className="flex flex-wrap items-center gap-x-3">
          <h2 id={`family-${familyId}`} className="font-hand text-3xl">
            {familyName}
          </h2>
          <Button variant="ghost" className={small} onClick={() => setFamilyDraft(familyName)}>
            Rename
          </Button>
        </div>
      ) : (
        <form
          className="flex flex-wrap items-end gap-2"
          onKeyDown={(e) => e.key === "Escape" && setFamilyDraft(null)}
          onSubmit={(e) => {
            e.preventDefault();
            run(() => renameOwnFamily(familyId, familyDraft), () => setFamilyDraft(null));
          }}
        >
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <Label htmlFor={`rename-${familyId}`}>Family name</Label>
            <Input id={`rename-${familyId}`} className={input} maxLength={60} required value={familyDraft} onChange={(e) => setFamilyDraft(e.target.value)} />
          </div>
          <Button type="submit" className={small} disabled={pending}>Save</Button>
          <Button variant="ghost" className={small} onClick={() => setFamilyDraft(null)}>Cancel</Button>
        </form>
      )}

      {error && (
        <p role="alert" className="text-sm font-semibold text-destructive">
          {error}
        </p>
      )}

      <ul className="divide-y divide-border">
        {people.map((p) => (
          <li key={p.id} className="flex flex-col gap-2 py-3">
            <div className="flex items-center gap-2.5">
              <PersonDot hex={colors[p.id]} />
              <div className="min-w-0">
                <p className="text-base font-semibold">{p.name}</p>
                <p className="truncate text-sm text-muted-foreground">
                  {[status(p), p.login?.email].filter(Boolean).join(". ")}
                </p>
              </div>
            </div>
            {!p.isSelf && inviting?.id !== p.id && (
              <div className="flex flex-wrap gap-1.5">
                {p.login === null && (
                  <Button variant="outline" className={small} disabled={pending} aria-label={`Invite ${p.name}`} onClick={() => setInviting({ id: p.id, email: "" })}>
                    Invite
                  </Button>
                )}
                {p.login?.status === "invited" && (
                  <Button
                    variant="outline"
                    className={small}
                    disabled={pending}
                    aria-label={`Send the invitation to ${p.name} again`}
                    onClick={() => run(() => inviteInOwnFamily({ familyId, personId: p.id, email: "" }), () => toast.success("Invitation sent"))}
                  >
                    Send again
                  </Button>
                )}
                {p.login && (
                  <Button
                    variant="outline"
                    className={small}
                    disabled={pending}
                    aria-label={p.isAdmin ? `Stop ${p.name} being an admin` : `Make ${p.name} an admin`}
                    onClick={() =>
                      run(
                        () => setOwnFamilyRole(familyId, p.id, p.isAdmin ? "member" : "admin"),
                        () => toast.success(p.isAdmin ? `${p.name} is no longer an admin` : `${p.name} is now an admin`),
                      )
                    }
                  >
                    {p.isAdmin ? "Remove as admin" : "Make admin"}
                  </Button>
                )}
                <Button variant="ghost" className={`${small} text-destructive`} disabled={pending} aria-label={`Remove ${p.name} from the family`} onClick={() => setRemoving(p)}>
                  Remove
                </Button>
              </div>
            )}
            {inviting?.id === p.id && (
              <form
                className="flex flex-wrap items-end gap-2"
                onKeyDown={(e) => e.key === "Escape" && setInviting(null)}
                onSubmit={(e) => {
                  e.preventDefault();
                  run(
                    () => inviteInOwnFamily({ familyId, personId: p.id, email: inviting.email }),
                    () => {
                      setInviting(null);
                      toast.success("Invitation sent");
                    },
                  );
                }}
              >
                <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                  <Label htmlFor={`invite-${p.id}`}>Email for {p.name}</Label>
                  <Input id={`invite-${p.id}`} type="email" required className={input} value={inviting.email} onChange={(e) => setInviting({ id: p.id, email: e.target.value })} />
                </div>
                <Button type="submit" className={small} disabled={pending}>Send invitation</Button>
                <Button variant="ghost" className={small} onClick={() => setInviting(null)}>Cancel</Button>
              </form>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={add} className="flex flex-col gap-4 bg-card p-4 shadow-[0_2px_10px_var(--paper-shadow)] sm:p-5">
        <h3 className="font-hand text-2xl leading-none">Add someone</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`add-name-${familyId}`}>Name</Label>
            <Input id={`add-name-${familyId}`} className={input} maxLength={60} required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`add-email-${familyId}`}>Email (optional)</Label>
            <Input id={`add-email-${familyId}`} type="email" className={input} value={email} onChange={(e) => setEmail(e.target.value)} aria-describedby={`add-help-${familyId}`} />
          </div>
        </div>
        <p id={`add-help-${familyId}`} className="text-sm text-muted-foreground">
          With an email they are invited to log in. Without one you can still tag them on vacations.
        </p>
        <Button type="submit" className="h-11 self-start px-5 text-sm" disabled={pending}>
          {email.trim() ? "Add and invite" : "Add"}
        </Button>
      </form>

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.name} from {familyName}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.login ? "They are logged out and lose access, unless they are in another family too. " : ""}
              Photos they uploaded and vacations they are tagged on stay.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                const target = removing;
                setRemoving(null);
                if (target) run(() => removeFromOwnFamily(familyId, target.id), () => toast.success(`${target.name} is removed`));
              }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
