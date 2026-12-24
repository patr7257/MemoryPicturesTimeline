"use client";

// The three parts of /admin, chosen by the URL hash: the numbers, the families
// and the people with their logins. The server cannot see the hash, so the
// first render uses the hint from the query and the hash is applied right after
// mount.
import { useEffect, useState } from "react";

import { FamiliesTab } from "@/components/family/FamiliesTab";
import { PeopleTab } from "@/components/family/PeopleTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { adminTabFor, type AdminTab } from "@/lib/family-admin";
import type { FamilyWithMembers } from "@/lib/family-queries";
import type { StorageInfo } from "@/lib/family-storage";
import type { AdminPerson } from "@/lib/member-queries";
import type { LoginEntry } from "@/lib/members";

const TABS: { id: AdminTab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "families", label: "Families" },
  { id: "people", label: "People" },
];

export function AdminTabs({
  overview,
  families,
  people,
  logins,
  colors,
  viewerEmail,
  invitePersonId,
  aboutPeople,
  storage,
}: {
  overview: React.ReactNode;
  families: FamilyWithMembers[];
  people: AdminPerson[];
  logins: LoginEntry[];
  colors: Record<string, string>;
  viewerEmail: string;
  invitePersonId: string | null;
  // The query is about people, so that tab opens without a hash.
  aboutPeople: boolean;
  storage: Record<string, StorageInfo>;
}) {
  const [tab, setTab] = useState<AdminTab>(() => adminTabFor("", aboutPeople));

  useEffect(() => {
    const read = () => setTab(adminTabFor(window.location.hash, aboutPeople));
    read();
    // A link to another tab from this page changes only the hash.
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [aboutPeople]);

  function change(next: AdminTab) {
    setTab(next);
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${next}`);
  }

  return (
    <Tabs value={tab} onValueChange={(v) => change(v as AdminTab)}>
      <TabsList aria-label="Admin" className="h-[3.25rem]! w-full max-w-2xl pointer-fine:h-9!">
        {TABS.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="text-sm">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="overview" className="pt-4">
        {overview}
      </TabsContent>
      <TabsContent value="families" className="max-w-2xl pt-4">
        <FamiliesTab families={families} people={people} colors={colors} storage={storage} />
      </TabsContent>
      <TabsContent value="people" className="max-w-2xl pt-4">
        <PeopleTab
          families={families}
          people={people}
          logins={logins}
          colors={colors}
          viewerEmail={viewerEmail}
          invitePersonId={invitePersonId}
        />
      </TabsContent>
    </Tabs>
  );
}
