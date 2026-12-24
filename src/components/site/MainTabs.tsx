"use client";

// The main pages in the top bar, in the app and in the example under /demo.
// Phones have them in the bottom bar.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Images, MapPin, Plane, Stamp, type LucideIcon } from "lucide-react";

import { useAppHref } from "@/components/demo/DemoProvider";
import { Button } from "@/components/ui/button";
import { PlanLock } from "@/components/upgrade/PlanLock";
import type { FeatureId } from "@/lib/features";
import { activeSection, appPath, NAV_TABS, tabSection, type TabKey } from "@/lib/nav";
import { cn } from "@/lib/utils";

export const TAB_ICONS: Record<TabKey, LucideIcon> = {
  timeline: Images,
  vacations: Plane,
  passport: Stamp,
  map: MapPin,
  countries: Globe,
};

// The tabs that need a personal plan. They open all the same: the page shows what
// it would be.
export const TAB_FEATURES: Partial<Record<TabKey, FeatureId>> = { countries: "countries" };

export function MainTabs() {
  const section = tabSection(activeSection(appPath(usePathname())));
  const toHref = useAppHref();
  return (
    <nav aria-label="Main" className="ml-auto hidden shrink-0 items-center gap-0.5 md:flex lg:gap-1">
      {NAV_TABS.map((tab) => {
        const Icon = TAB_ICONS[tab.key];
        const active = section === tab.key;
        const feature = TAB_FEATURES[tab.key];
        return (
          <Button
            key={tab.key}
            variant="ghost"
            nativeButton={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "h-9 px-2 text-[13px] whitespace-nowrap lg:px-3 lg:text-sm",
              active && "bg-muted font-semibold text-foreground",
            )}
            render={<Link href={toHref(tab.href)} />}
          >
            <Icon aria-hidden data-slot="icon" className="hidden lg:block" />
            {tab.label}
            {feature && <PlanLock feature={feature} iconOnly />}
          </Button>
        );
      })}
    </nav>
  );
}
