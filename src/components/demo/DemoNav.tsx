"use client";

// The top bar of the example: the app's own bar (AppNav) with "Log in" where the
// avatar would be. The phone's bottom bar is the app's.
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";

import { BottomBar } from "@/components/site/BottomBar";
import { Button } from "@/components/ui/button";
import { HowItWorksButton } from "@/components/walkthrough/HowItWorksButton";
import { demoHref } from "@/lib/demo/ids";
import { activeSection, appPath, NAV_TABS } from "@/lib/nav";
import { cn } from "@/lib/utils";

import { useLoginHref } from "./AccountNeededSheet";
import { useDemo } from "./DemoProvider";

const TAB = "h-9 px-2 text-[13px] whitespace-nowrap lg:px-3 lg:text-sm";

export function DemoNav() {
  const section = activeSection(appPath(usePathname()));
  const demo = useDemo();
  const login = useLoginHref();
  return (
    <MotionConfig reducedMotion="user">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] md:gap-3 xl:max-w-6xl">
          <Link
            href={demoHref("/timeline")}
            className="flex min-h-11 shrink-0 items-center font-hand text-[1.7rem] leading-none whitespace-nowrap md:text-xl lg:text-2xl xl:text-4xl"
          >
            Vacation Timeline
          </Link>

          <nav aria-label="Main" className="ml-auto hidden min-w-0 items-center gap-0.5 md:flex lg:gap-1">
            {NAV_TABS.map((tab) =>
              tab.key === "upload" ? (
                // Next to "Log in" there is no room for it below lg; the Vacations page has it too.
                <Button key={tab.key} variant="secondary" onClick={demo?.ask} className={cn(TAB, "mx-0.5 hidden lg:inline-flex")}>
                  {tab.label}
                </Button>
              ) : (
                <Button
                  key={tab.key}
                  variant="ghost"
                  nativeButton={false}
                  aria-current={section === tab.key ? "page" : undefined}
                  className={cn(TAB, section === tab.key && "bg-muted font-semibold text-foreground")}
                  render={<Link href={demoHref(tab.href)} />}
                >
                  {tab.label}
                </Button>
              ),
            )}
          </nav>

          <div className="ml-auto flex shrink-0 items-center gap-1 md:ml-2">
            <HowItWorksButton />
            <Button
              variant="outline"
              nativeButton={false}
              className="h-11 bg-card px-3 text-sm font-semibold md:pointer-fine:h-9"
              render={<Link href={login} />}
            >
              Log in
            </Button>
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
