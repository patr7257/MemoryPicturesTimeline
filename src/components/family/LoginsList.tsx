"use client";

import { useState, useTransition } from "react";
import { Link2, Mail, Pencil, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";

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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { LoginEntry } from "@/lib/members";

type Person = { id: string; name: string };
type MemberEntry = Extract<LoginEntry, { kind: "member" }>;

const btn = "h-11 pointer-fine:h-8";
const pickClass = "text-base sm:text-sm md:pointer-fine:h-9 md:pointer-fine:text-sm";
const ROLES = [
  { id: "member", label: "Member" },
  { id: "super_admin", label: "Super admin" },
];

function StatusBadge({ entry }: { entry: LoginEntry }) {
  if (entry.status === "invited") return <Badge variant="outline">Invited</Badge>;
  const n = entry.passkeyCount;
  return (
    <Badge variant="secondary">
      Active{n > 0 ? `, ${n} passkey${n === 1 ? "" : "s"}` : ""}
    </Badge>
  );
}

// The logins of everyone who may sign in: resend, edit role and person,
// remove, plus the logins that only exist in server config.
export function LoginsList({
  logins,
  people,
  viewerEmail,
  onLinkConfigLogin,
  oneFamily = false,
}: {
  logins: LoginEntry[];
  people: Person[];
  viewerEmail: string;
  onLinkConfigLogin: (email: string) => void;
  // On a family's own page, where this is a tab beside Invite.
  oneFamily?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRole, setEditRole] = useState("member");
  const [editPerson, setEditPerson] = useState("");
  const [removing, setRemoving] = useState<MemberEntry | null>(null);

  const members = logins.filter((l): l is MemberEntry => l.kind === "member");
  const configLogins = logins.filter((l) => l.kind !== "member");
  const isSelf = (email: string) => email.toLowerCase() === viewerEmail.toLowerCase();

  function resend(m: MemberEntry) {
    startTransition(async () => {
      const res = await resendInvite(m.id);
      if (res.ok) toast.success(`Invite sent to ${m.email}`);
      else toast.error(res.error);
    });
  }

  function saveEdit(m: MemberEntry) {
    startTransition(async () => {
      const res = await updateMember({ id: m.id, role: editRole, personId: editPerson });
      if (res.ok) {
        toast.success("Saved");
        setEditingId(null);
      } else toast.error(res.error);
    });
  }

  function confirmRemove() {
    const m = removing;
    if (!m) return;
    startTransition(async () => {
      const res = await removeMember(m.id);
      setRemoving(null);
      if (res.ok) toast.success(`${m.email} removed`);
      else toast.error(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3" aria-labelledby="members-heading">
        <h2 id="members-heading" className={oneFamily ? "sr-only" : "font-hand text-2xl"}>
          Logins
        </h2>
        {members.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            No logins here. Use {oneFamily ? "the Invite tab" : "the form above"}: add someone with their email and they can request a sign-in link on the login page and add a passkey.
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {members.map((m) => {
            const self = isSelf(m.email);
            const editing = editingId === m.id;
            return (
              <li key={m.id} className="flex flex-col gap-3 rounded-lg border bg-card p-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-hand text-xl">{m.personName}</span>
                  <Badge variant={m.role === "super_admin" ? "default" : "secondary"}>
                    {m.role === "super_admin" ? "Super admin" : "Member"}
                  </Badge>
                  <StatusBadge entry={m} />
                  {self && <Badge variant="outline">You</Badge>}
                </div>
                <p className="min-w-0 text-sm break-all text-muted-foreground">{m.email}</p>

                {editing ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="flex flex-1 flex-col gap-1 text-xs">
                      <span aria-hidden>Person</span>
                      <PickSheet
                        title="Person"
                        name="Person"
                        label={people.find((p) => p.id === editPerson)?.name ?? "Choose a person..."}
                        options={people.map((p) => ({ id: p.id, label: p.name }))}
                        value={[editPerson]}
                        onPick={([id]) => setEditPerson(id)}
                        className={pickClass}
                      />
                    </div>
                    <div className="flex flex-1 flex-col gap-1 text-xs">
                      <span aria-hidden>Role</span>
                      <PickSheet
                        title="Role"
                        name="Role"
                        label={ROLES.find((r) => r.id === editRole)?.label ?? editRole}
                        options={ROLES}
                        value={[editRole]}
                        onPick={([id]) => setEditRole(id)}
                        disabled={self}
                        className={pickClass}
                      />
                    </div>
                    <Button className={btn} disabled={pending} onClick={() => saveEdit(m)}>
                      Save
                    </Button>
                    <Button variant="outline" className={btn} onClick={() => setEditingId(null)}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {m.status === "invited" && (
                      <Button
                        variant="outline"
                        className={btn}
                        disabled={pending}
                        onClick={() => resend(m)}
                      >
                        <Mail data-icon="inline-start" />
                        Resend invite
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      className={btn}
                      onClick={() => {
                        setEditingId(m.id);
                        setEditRole(m.role);
                        setEditPerson(m.personId);
                      }}
                    >
                      <Pencil data-icon="inline-start" />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      className={btn}
                      disabled={self}
                      onClick={() => setRemoving(m)}
                      aria-label={`Remove ${m.email}`}
                    >
                      <Trash2 data-icon="inline-start" />
                      Remove
                    </Button>
                  </div>
                )}
                {self && (
                  <p className="text-xs text-muted-foreground">
                    This is your own login. You cannot remove or demote it, so you cannot lock
                    yourself out.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {configLogins.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="config-heading">
          <h2 id="config-heading" className="font-hand text-2xl">
            Logins from server config
          </h2>
          <p className="text-xs text-muted-foreground">
            These can sign in but are not in the member list. They are read-only here: link one to
            a person to manage it in the app.
          </p>
          <ul className="flex flex-col gap-2">
            {configLogins.map((c) => (
              <li
                key={c.email}
                className="flex flex-col gap-2 rounded-lg border border-dashed bg-card p-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="text-sm break-all">{c.email}</p>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="outline">
                      {c.kind === "config_super_admin"
                        ? "Super admin from server config"
                        : "Legacy allowlist, not linked to a person"}
                    </Badge>
                    <StatusBadge entry={c} />
                  </div>
                </div>
                <Button variant="outline" className={btn} onClick={() => onLinkConfigLogin(c.email)}>
                  <Link2 data-icon="inline-start" />
                  Link to a person
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AlertDialog open={removing !== null} onOpenChange={(o) => !o && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remove {removing?.personName} ({removing?.email})?
            </AlertDialogTitle>
            <AlertDialogDescription>
              They lose access straight away and are signed out everywhere. Their photos and
              comments stay. You can invite them again later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className={btn}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className={btn}
              disabled={pending}
              onClick={confirmRemove}
            >
              Remove login
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
