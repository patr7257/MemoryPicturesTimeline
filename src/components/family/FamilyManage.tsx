"use client";

// The page of one family for a super admin: its name, storage, people and
// logins. What goes across families is on /admin.
import { useEffect } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { renameFamily } from "@/actions/family";
import { FamilyName } from "@/components/family/FamilyName";
import { FamilyStorage } from "@/components/family/FamilyStorage";
import { PeopleTab } from "@/components/family/PeopleTab";
import type { FamilyWithMembers } from "@/lib/family-queries";
import type { StorageInfo } from "@/lib/family-storage";
import type { AdminPerson } from "@/lib/member-queries";
import type { LoginEntry } from "@/lib/members";

const FAMILIES = "/admin#families" as Route;

export function FamilyManage({
  family,
  people,
  logins,
  colors,
  takenColors,
  viewerEmail,
  storage,
}: {
  family: FamilyWithMembers;
  people: AdminPerson[];
  logins: LoginEntry[];
  colors: Record<string, string>;
  takenColors: Record<string, string[]>;
  viewerEmail: string;
  storage: StorageInfo | undefined;
}) {
  const router = useRouter();

  // An old link to the Families tab that used to be here. Only the browser
  // sees the hash.
  useEffect(() => {
    if (window.location.hash === "#families") router.replace(FAMILIES);
  }, [router]);

  return (
    <main className="mx-auto max-w-2xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      <h1 className="font-hand mb-5 text-4xl leading-none sm:text-5xl">My family</h1>
      <div className="mb-8 flex flex-col gap-2">
        <FamilyName familyId={family.id} name={family.name} rename={(name) => renameFamily(family.id, name)} />
        <FamilyStorage info={storage} />
      </div>
      <PeopleTab
        only={family}
        families={[family]}
        people={people}
        logins={logins}
        colors={colors}
        takenColors={takenColors}
        viewerEmail={viewerEmail}
        invitePersonId={null}
      />
      <p className="mt-8 text-sm text-muted-foreground">
        To add someone from another family, or to see everyone, go to{" "}
        <Link href={FAMILIES} className="font-semibold text-foreground underline underline-offset-4">
          all families
        </Link>
        .
      </p>
    </main>
  );
}
