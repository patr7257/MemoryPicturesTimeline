"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";

import { NotificationBell } from "@/components/notifications/NotificationBell";
import { AccountMenu } from "@/components/site/AccountMenu";
import { BottomBar } from "@/components/site/BottomBar";
import { MainTabs } from "@/components/site/MainTabs";
import { HowItWorksButton } from "@/components/walkthrough/HowItWorksButton";
import { activeSection, inAccountMenu } from "@/lib/nav";
import type { Role } from "@/lib/access-policy";

export type NavViewer = {
  name: string;
  email: string;
  role: Role;
  // What the person chose for their avatar: letters, and a "#rrggbb" colour.
  // Without them it is the first letter in the default colour.
  initials?: string;
  color?: string | null;
};

// Rendered inside (app)/layout.tsx on every signed-in page. The layout adds
// the bottom padding that keeps content clear of the phone tab bar.
export function AppNav({
  viewer,
  families,
  activeFamilyId,
}: {
  viewer: NavViewer;
  // With two or more, the account menu switches between them.
  families: { id: string; name: string }[];
  activeFamilyId: string | null;
}) {
  const section = activeSection(usePathname());
  return (
    <MotionConfig reducedMotion="user">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto flex h-14 max-w-5xl items-center xl:max-w-6xl gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] md:gap-3">
          <Link
            href="/timeline"
            className="flex min-h-11 shrink-0 items-center font-hand text-3xl leading-none whitespace-nowrap md:text-xl lg:text-2xl xl:text-3xl"
          >
            Vacation Timeline
          </Link>

          <MainTabs />

          <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-0 md:gap-3">
            <HowItWorksButton member />
            <NotificationBell />
            <AccountMenu
              viewer={viewer}
              families={families}
              activeFamilyId={activeFamilyId}
              current={inAccountMenu(section)}
            />
          </div>
        </div>
      </header>

      <BottomBar />
    </MotionConfig>
  );
}
