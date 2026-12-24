"use client";

// The people with their logins, and the invitations, of one family for a super admin. What goes
// across families is on /admin.
import { useEffect } from "react";
import type { Route } from "next";
import { useRouter } from "next/navigation";

import { FamilyTabs, openFamilyTab } from "@/components/family/FamilyTabs";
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
}: {
  family: FamilyWithMembers;
  people: AdminPerson[];
  logins: LoginEntry[];
  colors: Record<string, string>;
  takenColors: Record<string, string[]>;
  viewerEmail: string;
}) {
  const router = useRouter();

  // An old link to the Families tab that used to be here. Only the browser
  // sees the hash.
  useEffect(() => {
    if (window.location.hash === "#families") router.replace("/admin#families" as Route);
  }, [router]);

  return (
    <FamilyTabs>
      <PeopleTab
        only={family}
        openInvite={() => openFamilyTab("invite")}
        families={[family]}
        people={people}
        logins={logins}
        colors={colors}
        takenColors={takenColors}
        viewerEmail={viewerEmail}
        invitePersonId={null}
      />
    </FamilyTabs>
  );
}
