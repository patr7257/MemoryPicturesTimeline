"use client";

// The people of one family with their logins and invitations, for a super admin.
// What goes across families is on /admin.
import { useEffect } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";

import { PeopleTab } from "@/components/family/PeopleTab";
import type { FamilyWithMembers } from "@/lib/family-queries";
import type { AdminPerson } from "@/lib/member-queries";
import type { LoginEntry } from "@/lib/members";

export function FamilyManage({
  family,
  people,
  logins,
  colors,
  takenColors,
  viewerEmail,
  inviteOpen,
}: {
  family: FamilyWithMembers;
  people: AdminPerson[];
  logins: LoginEntry[];
  colors: Record<string, string>;
  takenColors: Record<string, string[]>;
  viewerEmail: string;
  // Opens with the form.
  inviteOpen: boolean;
}) {
  const router = useRouter();

  // An old link to the Families tab that used to be here. Only the browser
  // sees the hash.
  useEffect(() => {
    if (window.location.hash === "#families") router.replace("/admin#families" as Route);
  }, [router]);

  return (
    <PeopleTab
      only={family}
      inviteOpen={inviteOpen}
      families={[family]}
      people={people}
      logins={logins}
      colors={colors}
      takenColors={takenColors}
      viewerEmail={viewerEmail}
      invitePersonId={null}
    />
  );
}
