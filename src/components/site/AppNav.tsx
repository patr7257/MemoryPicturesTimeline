"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import {
  Cast,
  Globe,
  Images,
  LogOut,
  MapPin,
  Menu,
  Plane,
  Plus,
  Settings,
  ShieldCheck,
  Upload,
  Users,
  type LucideIcon,
} from "lucide-react";

import { useFamilySwitch } from "@/components/settings/useFamilySwitch";
import { SignOutDialog } from "@/components/auth/SignOutDialog";
import { useCastMenu } from "@/components/cast/CastProvider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { activeSection, desktopTabs, viewerInitial, type NavSection } from "@/lib/nav";
import type { Role } from "@/lib/access-policy";
import { cn } from "@/lib/utils";

export type NavViewer = { name: string; email: string; role: Role };

const ICONS: Record<NavSection, LucideIcon> = {
  timeline: Images,
  vacations: Plane,
  upload: Upload,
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
  // With two or more, the avatar menu switches between them.
  families: { id: string; name: string }[];
  activeFamilyId: string | null;
}) {
  const section = activeSection(usePathname());
  const [moreOpen, setMoreOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const castToTv = useCastMenu();
  const familySwitch = useFamilySwitch(families, activeFamilyId);
  const moreActive =
    section === "countries" ||
    section === "family" ||
    section === "settings";

  function askSignOut() {
    setMoreOpen(false);
    setSignOutOpen(true);
  }

  return (
    <MotionConfig reducedMotion="user">
      <header className="sticky top-0 z-40 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur supports-backdrop-filter:bg-background/75">
        <div className="mx-auto flex h-14 max-w-5xl items-center xl:max-w-6xl gap-2 pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] md:gap-3">
          <Link
            href="/timeline"
            className="flex min-h-11 shrink-0 items-center font-hand text-3xl leading-none whitespace-nowrap md:text-xl lg:text-2xl xl:text-4xl"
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
                  <Icon data-slot="icon" className="hidden lg:block" />
                  {tab.label}
                </Button>
              );
            })}
          </nav>

          <div className="ml-auto md:ml-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label="Account menu"
                aria-current={section === "settings" ? "page" : undefined}
                className={cn(
                  "flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm hover:bg-muted md:pointer-fine:h-9 lg:pr-2.5",
                  section === "settings" && "bg-muted",
                )}
              >
                <Avatar>
                  <AvatarFallback className="bg-primary/15 font-semibold text-accent-foreground">
                    {viewerInitial(viewer.name, viewer.email)}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden max-w-28 truncate lg:inline">{viewer.name}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-56">
                {families.length > 1 && (
                  <>
                    <DropdownMenuRadioGroup
                      aria-label="Family"
                      value={activeFamilyId}
                      onValueChange={(id: string) => familySwitch.change(id)}
                    >
                      {families.map((f) => (
                        <DropdownMenuRadioItem key={f.id} value={f.id} closeOnClick disabled={familySwitch.pending} className="min-h-11 text-sm md:pointer-fine:min-h-9">
                          <span className="max-w-56 truncate">{f.name}</span>
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                    <DropdownMenuSeparator />
                  </>
                )}
                <DropdownMenuItem render={<Link href="/settings" />} className="min-h-11 text-sm md:pointer-fine:min-h-9">
                  <Settings /> Settings
                </DropdownMenuItem>
                <DropdownMenuItem className="min-h-11 text-sm md:pointer-fine:min-h-9" onClick={castToTv}>
                  <Cast /> Cast to TV
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="min-h-11 text-sm md:pointer-fine:min-h-9" onClick={() => setSignOutOpen(true)}>
                  <LogOut /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] backdrop-blur md:hidden"
      >
        <ul className="mx-auto flex h-16 max-w-md items-stretch">
          <TabLink href="/timeline" label="Timeline" Icon={Images} active={section === "timeline"} />
          <TabLink href="/vacations" label="Vacations" Icon={Plane} active={section === "vacations"} />
          <li className="flex flex-1 items-center justify-center">
            <Link
              href="/upload"
              aria-label="Add photos"
              aria-current={section === "upload" ? "page" : undefined}
              className={cn(
                "flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-transform active:scale-95",
                section === "upload" && "ring-2 ring-primary/40 ring-offset-2 ring-offset-background",
              )}
            >
              <Plus className="size-6" />
            </Link>
          </li>
          <TabLink href="/map" label="Map" Icon={MapPin} active={section === "map"} />
          <li className="flex flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              aria-haspopup="dialog"
              aria-current={moreActive ? "page" : undefined}
              className={cn(
                "relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                moreActive ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Menu className="size-5" />
              More
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)] md:hidden">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <ul className="px-2 pb-2">
            <SheetLink href="/countries" Icon={Globe} active={section === "countries"} onNavigate={() => setMoreOpen(false)}>
              Countries
            </SheetLink>
            <SheetLink href="/family" Icon={Users} active={section === "family"} onNavigate={() => setMoreOpen(false)}>
              Family
            </SheetLink>
            <SheetLink href="/settings" Icon={Settings} active={section === "settings"} onNavigate={() => setMoreOpen(false)}>
              Settings
            </SheetLink>
            <li>
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  castToTv();
                }}
                className="flex min-h-12 w-full items-center gap-3 px-3 text-left text-sm font-medium"
              >
                <Cast className="size-5" /> Cast to TV
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={askSignOut}
                className="flex min-h-12 w-full items-center gap-3 px-3 text-left text-sm font-medium text-destructive"
              >
                <LogOut className="size-5" /> Sign out
              </button>
            </li>
          </ul>
        </SheetContent>
      </Sheet>

      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </MotionConfig>
  );
}

function TabLink({
  href,
  label,
  Icon,
  active,
}: {
  href: "/timeline" | "/vacations" | "/map";
  label: string;
  Icon: LucideIcon;
  active: boolean;
}) {
  return (
    <li className="flex flex-1">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex min-h-11 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
          active ? "text-primary" : "text-muted-foreground",
        )}
      >
        {active && (
          <motion.span
            layoutId="mobile-tab-indicator"
            className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-primary"
            transition={{ type: "spring", stiffness: 500, damping: 40 }}
          />
        )}
        <Icon className="size-5" />
        {label}
      </Link>
    </li>
  );
}

function SheetLink({
  href,
  Icon,
  active,
  onNavigate,
  children,
}: {
  href: "/countries" | "/family" | "/settings";
  Icon: LucideIcon;
  active: boolean;
  onNavigate: () => void;
  children: React.ReactNode;
}) {
  return (
    <li>
      <Link
        href={href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex min-h-12 items-center gap-3 px-3 text-sm font-medium",
          active && "bg-muted text-primary",
        )}
      >
        <Icon className="size-5" /> {children}
      </Link>
    </li>
  );
}
