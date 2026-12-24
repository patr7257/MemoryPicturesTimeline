"use client";

// The phone's bottom bar, in the app and in the example under /demo. It lists the
// main pages; on a settings page it is the settings menu instead, with a way back
// pinned at the left.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import {
  Bell,
  ChevronLeft,
  CreditCard,
  KeyRound,
  User,
  Users,
  type LucideIcon,
} from "lucide-react";

import { useAppHref } from "@/components/demo/DemoProvider";
import { TAB_FEATURES, TAB_ICONS } from "@/components/site/MainTabs";
import { PlanLock } from "@/components/upgrade/PlanLock";
import type { FeatureId } from "@/lib/features";
import {
  activeSection,
  appPath,
  inSettings,
  NAV_TABS,
  onSettingsTab,
  SETTINGS_TABS,
  settingsBackHref,
  tabSection,
} from "@/lib/nav";
import { cn } from "@/lib/utils";

const SETTINGS_ICONS: Record<(typeof SETTINGS_TABS)[number]["href"], LucideIcon> = {
  "/settings": User,
  "/settings/my-family": Users,
  "/settings/security": KeyRound,
  "/settings/notifications": Bell,
  "/settings/subscription": CreditCard,
};

const LAST_PAGE = "vt.lastPage";

// The last page outside settings, for this browser tab.
function useLastPage(pathname: string): string | null {
  const search = useSearchParams().toString();
  useEffect(() => {
    if (activeSection(pathname) === "settings") return;
    try {
      sessionStorage.setItem(LAST_PAGE, search ? `${pathname}?${search}` : pathname);
    } catch {
      // Storage refused: Back goes to the timeline.
    }
  }, [pathname, search]);
  return useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return sessionStorage.getItem(LAST_PAGE);
      } catch {
        return null;
      }
    },
    () => null,
  );
}

type Item = { href: Route; label: string; Icon: LucideIcon; active: boolean; feature?: FeatureId };

const ITEM = "relative flex min-h-11 flex-col items-center justify-center gap-0.5 text-[11px] font-medium whitespace-nowrap";

export function BottomBar() {
  const pathname = usePathname();
  const settings = inSettings(pathname);
  const back = settingsBackHref(useLastPage(pathname));
  const section = tabSection(activeSection(appPath(pathname)));
  const toHref = useAppHref();

  return (
    <nav
      aria-label={settings ? "Settings menu" : "Pages"}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur md:hidden"
    >
      <motion.div
        key={settings ? "settings" : "main"}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="mx-auto flex h-16 max-w-md"
      >
        {settings ? (
          <>
            <div className="flex shrink-0 border-r border-border p-1">
              <Link href={back as Route} className={cn(ITEM, "w-14 text-foreground")}>
                <ChevronLeft aria-hidden className="size-5" />
                Back
              </Link>
            </div>
            <ScrollTabs
              indicator="settings-tab-indicator"
              // Three and a half in view.
              itemClassName="basis-[calc(100%/3.5)]"
              items={SETTINGS_TABS.map((tab) => ({
                ...tab,
                Icon: SETTINGS_ICONS[tab.href],
                active: onSettingsTab(tab.href, pathname),
              }))}
            />
          </>
        ) : (
          <ScrollTabs
            indicator="mobile-tab-indicator"
            // Up to five fill the width; from six, half of the sixth shows.
            itemClassName="basis-[calc(100%/5.5)]"
            items={NAV_TABS.map((tab) => ({
              href: toHref(tab.href),
              label: tab.label,
              Icon: TAB_ICONS[tab.key],
              active: section === tab.key,
              feature: TAB_FEATURES[tab.key],
            }))}
          />
        )}
      </motion.div>
    </nav>
  );
}

// A row of tabs that scrolls sideways, fading at a side that has more.
function ScrollTabs({ items, itemClassName, indicator }: { items: Item[]; itemClassName: string; indicator: string }) {
  const list = useRef<HTMLUListElement>(null);
  const moved = useRef(false);
  const [more, setMore] = useState({ left: false, right: false });
  const active = items.find((item) => item.active)?.href;

  function measure() {
    const el = list.current;
    if (!el) return;
    const left = el.scrollLeft > 1;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
    setMore((was) => (was.left === left && was.right === right ? was : { left, right }));
  }

  // Scrolls the row only, never the page.
  function reveal(behavior: ScrollBehavior) {
    const el = list.current;
    const item = el?.querySelector('[aria-current="page"]')?.closest("li");
    if (!el || !item) return;
    el.scrollTo({ left: item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2, behavior });
  }

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reveal(moved.current && !still ? "smooth" : "instant");
    moved.current = true;
    measure();
  }, [active]);

  // Also when the bar appears on a narrowed window or the phone is turned.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      reveal("instant");
      measure();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative min-w-0 flex-1">
      <motion.ul
        ref={list}
        layoutScroll
        onScroll={measure}
        className="relative flex h-full snap-x snap-proximity overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map(({ href, label, Icon, active: on, feature }) => (
          // The padding leaves room for the focus ring inside the scrolling row.
          <li key={href} className={cn("flex shrink-0 grow snap-start p-1", itemClassName)}>
            <Link
              href={href}
              aria-current={on ? "page" : undefined}
              className={cn(ITEM, "flex-1 px-0.5", on ? "text-primary" : "text-muted-foreground")}
            >
              {on && (
                <motion.span
                  layoutId={indicator}
                  className="absolute inset-x-3 top-0 h-0.5 bg-primary"
                  transition={{ type: "spring", stiffness: 500, damping: 40 }}
                />
              )}
              <Icon aria-hidden className="size-5" />
              {label}
              {/* In the corner, so the tabs stay level. */}
              {feature && <PlanLock feature={feature} iconOnly className="absolute top-1.5 right-1.5" />}
            </Link>
          </li>
        ))}
      </motion.ul>
      {more.left && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-linear-to-r from-background to-transparent" />
      )}
      {more.right && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-linear-to-l from-background to-transparent" />
      )}
    </div>
  );
}
