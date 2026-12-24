"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { onSettingsTab, SETTINGS_TABS } from "@/lib/nav";
import { cn } from "@/lib/utils";

// The settings pages: a list beside the page on a computer. On a phone the
// bottom bar is this menu (components/site/BottomBar). Each tab has its address.
export function SettingsNav() {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="mt-6 hidden md:block">
      <ul className="grid list-none grid-cols-1 gap-1.5 p-0">
        {SETTINGS_TABS.map((tab) => {
          const active = onSettingsTab(tab.href, path);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center rounded-lg px-4 text-base font-semibold transition-colors duration-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground",
                  active ? "bg-card shadow-[0_2px_10px_var(--paper-shadow)]" : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
