"use client";

// The top bar of the example: the app's own bar (AppNav) with "Log in" beside the
// example person's menu. The phone's bottom bar is the app's.
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";

import { BottomBar } from "@/components/site/BottomBar";
import { MainTabs } from "@/components/site/MainTabs";
import { Button } from "@/components/ui/button";
import { HowItWorksButton } from "@/components/walkthrough/HowItWorksButton";
import { demoHref } from "@/lib/demo/ids";
import { activeSection, appPath, inAccountMenu } from "@/lib/nav";

import { useLoginHref } from "./AccountNeededSheet";
import { DemoBell } from "./DemoBell";
import { DemoAccountMenu, type DemoViewer } from "./DemoAccountMenu";

export function DemoNav({ viewer }: { viewer: DemoViewer }) {
  const section = activeSection(appPath(usePathname()));
  const login = useLoginHref();
  return (
    <MotionConfig reducedMotion="user">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] md:gap-3 xl:max-w-6xl">
          <Link
            href={demoHref("/timeline")}
            className="flex min-h-11 shrink-0 items-center font-hand text-xl leading-none whitespace-nowrap min-[400px]:text-2xl md:text-xl lg:text-2xl xl:text-4xl"
          >
            Vacation Timeline
          </Link>

          <MainTabs />

          <div className="ml-auto flex shrink-0 items-center min-[400px]:gap-1 md:ml-0 md:gap-2">
            <HowItWorksButton />
            <DemoBell />
            <Button
              variant="outline"
              nativeButton={false}
              className="h-11 bg-card px-3 text-sm font-semibold md:pointer-fine:h-9"
              render={<Link href={login} />}
            >
              Log in
            </Button>
            <DemoAccountMenu viewer={viewer} current={inAccountMenu(section)} />
          </div>
        </div>
      </header>

      {/* It reads the address, which a page built ahead of time does not know. */}
      <Suspense
        fallback={
          <div className="fixed inset-x-0 bottom-0 z-40 h-[calc(4rem+env(safe-area-inset-bottom))] border-t border-border bg-background/95 md:hidden" />
        }
      >
        <BottomBar />
      </Suspense>
    </MotionConfig>
  );
}
