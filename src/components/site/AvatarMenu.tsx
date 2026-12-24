"use client";

// The menu behind an initial: its look and the rows the app (AccountMenu) and
// the example (DemoAccountMenu) share. It is a popover and not a menu, so the
// family picker's sheet can open from it and close again without taking it down.
import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import { Play, Users } from "lucide-react";

import { useAppHref } from "@/components/demo/DemoProvider";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { slideshowHref } from "@/lib/nav";
import { textOn } from "@/lib/person-colors";
import { cn } from "@/lib/utils";

// One icon column: every row has the same padding, gap and icon size.
export const MENU_ROW =
  "flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium hover:bg-muted [&_svg]:size-4 [&_svg]:shrink-0";

export function MenuDivider() {
  return <div className="my-1 border-t border-border" />;
}

export function AvatarMenu({
  initials,
  color = null,
  current,
  children,
}: {
  initials: string;
  // The circle's own colour ("#rrggbb"), or null for the default.
  color?: string | null;
  // The page is one of those in this menu.
  current: boolean;
  children: (close: () => void) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        aria-label="Account menu"
        aria-current={current ? "page" : undefined}
        className={cn(
          "flex h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-sm hover:bg-muted md:pointer-fine:h-9 md:pointer-fine:min-w-9",
          current && "bg-muted",
        )}
      >
        <Avatar>
          <AvatarFallback
            className="bg-primary/15 font-semibold text-accent-foreground"
            style={color ? { backgroundColor: color, color: textOn(color) } : undefined}
          >
            {initials}
          </AvatarFallback>
        </Avatar>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="bottom" align="end" sideOffset={4} className="z-50">
          <Popover.Popup
            aria-label="Account"
            data-inset-focus
            className="max-h-(--available-height) w-64 overflow-y-auto overscroll-contain bg-popover py-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none"
          >
            {children(() => setOpen(false))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

// The first row: a link to the family's page and, as children, the separate
// button that changes the family.
export function MyFamilyRow({
  href,
  family,
  onNavigate,
  children,
}: {
  href: Route;
  // Null for someone in no family.
  family: string | null;
  onNavigate: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex">
      <Link
        href={href}
        onClick={onNavigate}
        aria-label={family ? `My family, ${family}` : "My family"}
        className={cn(MENU_ROW, "min-w-0 flex-1 py-1.5")}
      >
        <Users aria-hidden />
        <span className="min-w-0">
          <span className="block">My family</span>
          {family && <span className="block truncate text-xs font-normal text-muted-foreground">{family}</span>}
        </span>
      </Link>
      {children && (
        <>
          <span aria-hidden className="my-2 w-px shrink-0 bg-border" />
          {children}
        </>
      )}
    </div>
  );
}

// Reads the address only while the menu is open.
export function SlideshowRow({ onNavigate }: { onNavigate: () => void }) {
  const search = useSearchParams().toString();
  const toHref = useAppHref();
  return (
    <Link href={toHref(slideshowHref(search))} onClick={onNavigate} className={MENU_ROW}>
      <Play aria-hidden /> Start slideshow
    </Link>
  );
}
