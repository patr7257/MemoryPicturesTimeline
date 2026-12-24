"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig } from "motion/react";
import {
  Globe,
  Images,
  MapPin,
  Plane,
  Settings,
  ShieldCheck,
  Upload,
  Stamp,
  Users,
  type LucideIcon,
} from "lucide-react";

import { AccountMenu } from "@/components/site/AccountMenu";
import { BottomBar } from "@/components/site/BottomBar";
import { Button } from "@/components/ui/button";
import { HowItWorksButton } from "@/components/walkthrough/HowItWorksButton";
import { activeSection, desktopTabs, type NavSection } from "@/lib/nav";
import type { Role } from "@/lib/access-policy";
import { cn } from "@/lib/utils";

export type NavViewer = { name: string; email: string; role: Role };

const ICONS: Record<NavSection, LucideIcon> = {
  timeline: Images,
  vacations: Plane,
  upload: Upload,
  passport: Stamp,
  map: MapPin,
  countries: Globe,
  family: Users,
  admin: ShieldCheck,
  settings: Settings,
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

          <nav aria-label="Main" className="ml-auto hidden min-w-0 items-center gap-0.5 md:flex lg:gap-1">
            {desktopTabs(viewer.role).map((tab) => {
              const Icon = ICONS[tab.key];
              const active = section === tab.key;
              const primary = tab.key === "upload";
              return (
                <Button
                  key={tab.key}
                  variant={primary ? (active ? "default" : "secondary") : "ghost"}
                  nativeButton={false}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "h-9 px-2 text-[13px] whitespace-nowrap lg:px-3 lg:text-sm",
                    !primary && active && "bg-muted font-semibold text-foreground",
                    primary && "mx-0.5",
                  )}
                  render={<Link href={tab.href} />}
                >
                  <Icon data-slot="icon" className="hidden xl:block" />
                  {tab.label}
                </Button>
              );
            })}
          </nav>

          <div className="ml-auto flex items-center md:ml-2">
            {/* The bar is full from md up: the button gives back its own padding. */}
            <HowItWorksButton member className="size-11 md:-mr-1.5 md:-ml-2.5" />
            <AccountMenu
              viewer={viewer}
              families={families}
              activeFamilyId={activeFamilyId}
              current={section === "settings"}
            />
          </div>
        </div>
      </header>

      <BottomBar />
    </MotionConfig>
  );
}
