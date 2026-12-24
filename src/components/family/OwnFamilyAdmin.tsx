"use client";

// What an admin of a family that runs itself sees on its page: everyone in it,
// who can log in, and the ways to add, invite, promote and remove. Every rule
// is checked again in src/actions/own-family.ts.
import { useState, useTransition } from "react";
import { toast } from "@/lib/toast";

import {
  addToOwnFamily,
  inviteInOwnFamily,
  removeFromOwnFamily,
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
import { useUpgrade } from "@/components/upgrade/useUpgrade";
import type { ActionResult } from "@/lib/action-result";
import { loginRights } from "@/lib/members";
import type { OwnFamilyPerson } from "@/lib/own-family-queries";
import { LEAVING_NOTE } from "@/lib/share-rules";

import { FamilyMembers } from "./FamilyMembers";
import { MemberRow } from "./MemberRow";
import { PersonDot } from "./PersonDot";
import { SendAgain } from "./SendAgain";

const small = "h-11 px-3 text-sm pointer-fine:h-9";
const input = "h-11 text-base pointer-fine:h-10 md:text-sm";

export function OwnFamilyAdmin({
  familyId,
  familyName,
  people,
  colors,
  inviteOpen,
}: {
  familyId: string;
  familyName: string;
  people: OwnFamilyPerson[];
  colors: Record<string, string>;
  // Opens with the form.
  inviteOpen: boolean;
}) {
  const [pending, start] = useTransition();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  // The open row, with the address typed there for someone without a login.
  const [editing, setEditing] = useState<{ id: string; email: string } | null>(null);
  const [removing, setRemoving] = useState<OwnFamilyPerson | null>(null);
  const { refused, popup } = useUpgrade();
  const [inviting, setInviting] = useState(inviteOpen);
  // A refusal stays on the page as text, in the form or the row it is about.
  const [error, setError] = useState<{ in: "form" | "row"; text: string } | null>(null);
  const refusal = (where: "form" | "row") =>
    error?.in === where && (
      <p role="alert" className="text-sm font-semibold text-destructive">
        {error.text}
      </p>
    );

  // done runs after a success.
  function run(action: () => Promise<ActionResult>, done: () => void) {
    setError(null);
    start(async () => {
      const res = await action();
      if (res.ok) done();
      else setError({ in: "row", text: res.error });
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await addToOwnFamily({ familyId, name, email });
      if (!res.ok) {
        if (!refused(res)) setError({ in: "form", text: res.error });
        return;
      }
      if (res.mailSent === false) toast.warning(`${name.trim()} is added, but the invitation could not be sent. Try Send again.`);
      else toast.success(res.mailSent ? `${name.trim()} is added and invited` : `${name.trim()} is added`);
      setName("");
      setEmail("");
      setInviting(false);
    });
  }

  const sendAgain = (personId: string) => inviteInOwnFamily({ familyId, personId, email: "" });

  return (
    <>
      <FamilyMembers
        invite={inviting ? 0 : null}
        onInvite={(open) => {
          setError(null);
          setInviting(open);
        }}
        form={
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
            {refusal("form")}
            <Button type="submit" className="h-11 self-start px-5 text-sm" disabled={pending}>
              {email.trim() ? "Add and invite" : "Add"}
            </Button>
            {popup}
          </form>
        }
      >
        <ul className="flex flex-col gap-3">
          {people.map((p) => {
            const may = loginRights(p.isSelf, p.login?.status ?? null);
            const open = editing?.id === p.id;
            return (
              <MemberRow
                key={p.id}
                name={p.name}
                dot={<PersonDot hex={colors[p.id]} className="size-5" />}
                role={p.isAdmin ? "Family admin" : null}
                isSelf={p.isSelf}
                logins={p.login ? [p.login] : []}
                action={may.sendAgain && p.login && <SendAgain name={p.name} email={p.login.email} send={() => sendAgain(p.id)} />}
                open={open}
                // Nobody changes their own row: only another admin does.
                onToggle={
                  p.isSelf
                    ? null
                    : () => {
                        setError(null);
                        setEditing(open ? null : { id: p.id, email: "" });
                      }
                }
              >
                {open && (
                  <div className="flex flex-col gap-4 border-t pt-3">
                    {may.invite && (
                      <form
                        className="flex flex-wrap items-end gap-2"
                        onSubmit={(e) => {
                          e.preventDefault();
                          run(
                            () => inviteInOwnFamily({ familyId, personId: p.id, email: editing.email }),
                            () => {
                              setEditing(null);
                              toast.success("Invitation sent");
                            },
                          );
                        }}
                      >
                        <div className="flex min-w-48 flex-1 flex-col gap-1.5">
                          <Label htmlFor={`invite-${p.id}`}>Email for {p.name}</Label>
                          <Input id={`invite-${p.id}`} type="email" required className={input} value={editing.email} onChange={(e) => setEditing({ id: p.id, email: e.target.value })} />
                        </div>
                        <Button type="submit" className={small} disabled={pending}>Send invitation</Button>
                      </form>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {may.changeRole && (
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
                      <Button variant="outline" className={small} disabled={pending} onClick={() => setRemoving(p)}>
                        Remove from the family
                      </Button>
                    </div>
                    {refusal("row")}
                  </div>
                )}
              </MemberRow>
            );
          })}
        </ul>
      </FamilyMembers>

      <AlertDialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove {removing?.name} from {familyName}?</AlertDialogTitle>
            <AlertDialogDescription>
              {removing?.login ? "They are logged out and lose access, unless they are in another family too. " : ""}
              {LEAVING_NOTE} Photos they uploaded stay.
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
              Remove from the family
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
