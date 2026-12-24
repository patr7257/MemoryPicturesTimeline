"use client";

// One login of someone, opened from their row on the family's page: its role,
// whose it is, the invitation and taking the login away. The person stays.
import { useState, useTransition } from "react";

import { removeMember, resendInvite, updateMember } from "@/actions/family";
import { PickSheet } from "@/components/filter/PickSheet";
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
import { LOGIN_ROLES, loginRights, type MemberLogin } from "@/lib/members";
import { toast } from "@/lib/toast";

import { SendAgain } from "./OpenInvitations";

const btn = "h-11 px-3 text-sm pointer-fine:h-9";
const pickClass = "text-base md:pointer-fine:h-9 md:pointer-fine:text-sm";

export function LoginEditor({
  login,
  people,
  isSelf,
}: {
  login: MemberLogin;
  // Whom the login can belong to.
  people: { id: string; name: string }[];
  isSelf: boolean;
}) {
  const [pending, start] = useTransition();
  const [role, setRole] = useState<string>(login.role);
  const [personId, setPersonId] = useState(login.personId);
  const [removing, setRemoving] = useState(false);
  const may = loginRights(isSelf, login.status);
  const dirty = role !== login.role || personId !== login.personId;

  function save() {
    start(async () => {
      const res = await updateMember({ id: login.id, role, personId });
      if (res.ok) toast.success("Saved");
      else toast.error(res.error);
    });
  }

  function remove() {
    start(async () => {
      const res = await removeMember(login.id);
      setRemoving(false);
      if (res.ok) toast.success(`${login.email} can no longer log in`);
      else toast.error(res.error);
    });
  }

  return (
    <section aria-label={`Login ${login.email}`} className="flex flex-col gap-3 border-t pt-3">
      <div>
        <h4 className="font-semibold">Login</h4>
        <p className="break-all text-muted-foreground">
          {login.email}
          {login.passkeyCount > 0 && `, ${login.passkeyCount} passkey${login.passkeyCount === 1 ? "" : "s"}`}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <span aria-hidden>Role</span>
          <PickSheet
            title="Role"
            name="Role"
            label={LOGIN_ROLES.find((r) => r.id === role)?.label ?? role}
            options={LOGIN_ROLES}
            value={[role]}
            onPick={([id]) => setRole(id)}
            disabled={!may.changeRole}
            className={pickClass}
          />
        </div>
        <div className="flex flex-col gap-1">
          <span aria-hidden>Belongs to</span>
          <PickSheet
            title="Whose login is this?"
            name="Belongs to"
            label={people.find((p) => p.id === personId)?.name ?? login.personName}
            options={people.map((p) => ({ id: p.id, label: p.name }))}
            value={[personId]}
            onPick={([id]) => setPersonId(id)}
            className={pickClass}
          />
        </div>
      </div>
      {dirty && (
        <div className="flex gap-2">
          <Button className={btn} disabled={pending} onClick={save}>
            Save
          </Button>
          <Button
            variant="outline"
            className={btn}
            onClick={() => {
              setRole(login.role);
              setPersonId(login.personId);
            }}
          >
            Cancel
          </Button>
        </div>
      )}
      {isSelf && (
        <p className="text-muted-foreground">
          This is your own login. You cannot remove or demote it, so you cannot lock yourself out.
        </p>
      )}
      {(may.sendAgain || may.removeLogin) && (
        <div className="flex flex-wrap gap-2">
          {may.sendAgain && <SendAgain name={login.personName} email={login.email} send={() => resendInvite(login.id)} />}
          {may.removeLogin && (
            <Button variant="destructive" className={btn} disabled={pending} onClick={() => setRemoving(true)}>
              Remove login
            </Button>
          )}
        </div>
      )}

      <AlertDialog open={removing} onOpenChange={setRemoving}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove the login of {login.personName}?</AlertDialogTitle>
            <AlertDialogDescription>
              {login.email} can no longer log in and is signed out everywhere. {login.personName} stays in the family, with
              their photos and comments. You can invite them again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={btn}>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" className={btn} disabled={pending} onClick={remove}>
              Remove login
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
