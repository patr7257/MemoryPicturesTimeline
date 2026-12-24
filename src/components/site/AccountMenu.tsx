"use client";

// The menu behind the viewer's initial, the same on a phone and a computer. It
// is a popover and not a menu, so the family picker's sheet can open from it
// and close again without taking it down.
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Popover } from "@base-ui/react/popover";
import { Cast, LogOut, Play, Plus, Settings, Upload, Users } from "lucide-react";

import { SignOutDialog } from "@/components/auth/SignOutDialog";
import { useCastMenu } from "@/components/cast/CastProvider";
import { PickSheet } from "@/components/filter/PickSheet";
import { useFamilySwitch } from "@/components/settings/useFamilySwitch";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { slideshowHref, viewerInitial } from "@/lib/nav";
import { cn } from "@/lib/utils";

type Families = { id: string; name: string }[];

// One icon column: every row has the same padding, gap and icon size.
const ROW =
  "flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm font-medium hover:bg-muted [&_svg]:size-4 [&_svg]:shrink-0";

export function AccountMenu({
  viewer,
  families,
  activeFamilyId,
  current,
}: {
  viewer: { name: string; email: string };
  // With two or more, the menu switches between them.
  families: Families;
  activeFamilyId: string | null;
  // The viewer is on a settings page.
  current: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const castToTv = useCastMenu();
  const close = () => setOpen(false);

  return (
    <>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger
          aria-label="Account menu"
          aria-current={current ? "page" : undefined}
          className={cn(
            "flex h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm hover:bg-muted md:pointer-fine:h-9 lg:pr-2.5",
            current && "bg-muted",
          )}
        >
          <Avatar>
            <AvatarFallback className="bg-primary/15 font-semibold text-accent-foreground">
              {viewerInitial(viewer.name, viewer.email)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-28 truncate lg:inline">{viewer.name}</span>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner side="bottom" align="end" sideOffset={4} className="z-50">
            <Popover.Popup
              aria-label="Account"
              data-inset-focus
              className="max-h-(--available-height) w-64 overflow-y-auto overscroll-contain bg-popover py-1 text-popover-foreground shadow-md ring-1 ring-foreground/10 duration-100 outline-none data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none"
            >
              {families.length > 1 && (
                <div role="group" aria-label="Family" className="mb-1 border-b border-border pb-1">
                  <FamilyRow families={families} activeFamilyId={activeFamilyId} onSwitch={close} />
                </div>
              )}
              <Link href="/vacations?new=1" onClick={close} className={ROW}>
                <Plus aria-hidden /> New vacation
              </Link>
              <Link href="/upload" onClick={close} className={ROW}>
                <Upload aria-hidden /> Upload images
              </Link>
              <SlideshowRow onNavigate={close} />
              <button
                type="button"
                className={ROW}
                onClick={() => {
                  close();
                  castToTv();
                }}
              >
                <Cast aria-hidden /> Cast to TV
              </button>
              <div className="my-1 border-t border-border" />
              <Link href="/settings" onClick={close} className={ROW}>
                <Settings aria-hidden /> Settings
              </Link>
              <button
                type="button"
                className={ROW}
                onClick={() => {
                  close();
                  setSignOutOpen(true);
                }}
              >
                <LogOut aria-hidden /> Sign out
              </button>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </>
  );
}

function FamilyRow({
  families,
  activeFamilyId,
  onSwitch,
}: {
  families: Families;
  activeFamilyId: string | null;
  onSwitch: () => void;
}) {
  const familySwitch = useFamilySwitch(families, activeFamilyId);
  return (
    <PickSheet
      label={families.find((f) => f.id === activeFamilyId)?.name ?? "Choose a family"}
      title="Family"
      Icon={Users}
      options={families.map((f) => ({ id: f.id, label: f.name }))}
      value={activeFamilyId ? [activeFamilyId] : []}
      onPick={([id]) => {
        if (!id || familySwitch.pending) return;
        familySwitch.change(id);
        onSwitch();
      }}
      className={cn(ROW, "h-11 justify-start border-0 bg-transparent md:pointer-fine:h-11 md:pointer-fine:text-sm")}
    />
  );
}

// Reads the address only while the menu is open.
function SlideshowRow({ onNavigate }: { onNavigate: () => void }) {
  const search = useSearchParams().toString();
  return (
    <Link href={slideshowHref(search)} onClick={onNavigate} className={ROW}>
      <Play aria-hidden /> Start slideshow
    </Link>
  );
}
