"use client";

// The menu behind the viewer's initial, the same on a phone and a computer.
import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { Cast, LogOut, Plus, Settings, ShieldCheck, Upload } from "lucide-react";

import { SignOutDialog } from "@/components/auth/SignOutDialog";
import { useCastMenu } from "@/components/cast/CastProvider";
import { PickSheet } from "@/components/filter/PickSheet";
import { useFamilySwitch } from "@/components/settings/useFamilySwitch";
import { AvatarMenu, MENU_ROW, MenuDivider, MyFamilyRow, SlideshowRow } from "@/components/site/AvatarMenu";
import type { NavViewer } from "@/components/site/AppNav";
import { viewerInitial } from "@/lib/nav";

type Families = { id: string; name: string }[];

export function AccountMenu({
  viewer,
  families,
  activeFamilyId,
  current,
}: {
  viewer: NavViewer;
  // With two or more, the menu switches between them.
  families: Families;
  activeFamilyId: string | null;
  // The viewer is on a page of this menu.
  current: boolean;
}) {
  const [signOutOpen, setSignOutOpen] = useState(false);
  const castToTv = useCastMenu();
  const active = families.find((f) => f.id === activeFamilyId);

  return (
    <>
      <AvatarMenu
        initials={viewer.initials || viewerInitial(viewer.name, viewer.email)}
        color={viewer.color}
        current={current}
      >
        {(close) => (
          <>
            <MyFamilyRow
              href={(active ? `/family/${active.id}` : "/family") as Route}
              family={active?.name ?? null}
              onNavigate={close}
            >
              {families.length > 1 && <ChangeFamily families={families} activeFamilyId={activeFamilyId} onSwitch={close} />}
            </MyFamilyRow>
            <MenuDivider />
            <Link href="/vacations?new=1" onClick={close} className={MENU_ROW}>
              <Plus aria-hidden /> New vacation
            </Link>
            <Link href="/upload" onClick={close} className={MENU_ROW}>
              <Upload aria-hidden /> Upload images
            </Link>
            <SlideshowRow onNavigate={close} />
            <button
              type="button"
              className={MENU_ROW}
              onClick={() => {
                close();
                castToTv();
              }}
            >
              <Cast aria-hidden /> Cast to TV
            </button>
            <MenuDivider />
            {viewer.role === "super_admin" && (
              <Link href="/admin" onClick={close} className={MENU_ROW}>
                <ShieldCheck aria-hidden /> Admin
              </Link>
            )}
            <Link href="/settings" onClick={close} className={MENU_ROW}>
              <Settings aria-hidden /> Settings
            </Link>
            <button
              type="button"
              className={MENU_ROW}
              onClick={() => {
                close();
                setSignOutOpen(true);
              }}
            >
              <LogOut aria-hidden /> Sign out
            </button>
          </>
        )}
      </AvatarMenu>
      <SignOutDialog open={signOutOpen} onOpenChange={setSignOutOpen} />
    </>
  );
}

// Only the chevron shows; its words are for screen readers.
function ChangeFamily({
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
      label="Change family"
      title="Change family"
      align="end"
      options={families.map((f) => ({ id: f.id, label: f.name }))}
      value={activeFamilyId ? [activeFamilyId] : []}
      onPick={([id]) => {
        if (!id || familySwitch.pending) return;
        familySwitch.change(id);
        onSwitch();
      }}
      className="relative h-auto min-h-11 w-11 shrink-0 justify-center self-stretch border-0 bg-transparent px-0 md:pointer-fine:h-auto [&>span]:sr-only"
    />
  );
}
