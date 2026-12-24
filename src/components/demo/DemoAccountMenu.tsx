"use client";

// The menu behind the example person's initial, with the look of the app's own.
// What needs an account opens the "Account needed" sheet.
import { Plus, Settings, Upload } from "lucide-react";

import { AvatarMenu, MENU_ROW, MenuDivider, MyFamilyRow, SlideshowRow } from "@/components/site/AvatarMenu";
import { demoHref } from "@/lib/demo/ids";
import { viewerInitial } from "@/lib/nav";

import { useDemo } from "./DemoProvider";

export type DemoViewer = { name: string; color: string; family: string };

export function DemoAccountMenu({ viewer, current }: { viewer: DemoViewer; current: boolean }) {
  const demo = useDemo();
  return (
    <AvatarMenu initials={viewerInitial(viewer.name, "")} color={viewer.color} current={current}>
      {(close) => {
        const ask = () => {
          close();
          demo?.ask();
        };
        return (
          <>
            <MyFamilyRow href={demoHref("/family")} family={viewer.family} onNavigate={close} />
            <MenuDivider />
            <button type="button" className={MENU_ROW} onClick={ask}>
              <Plus aria-hidden /> New vacation
            </button>
            <button type="button" className={MENU_ROW} onClick={ask}>
              <Upload aria-hidden /> Upload images
            </button>
            <SlideshowRow onNavigate={close} />
            <MenuDivider />
            <button type="button" className={MENU_ROW} onClick={ask}>
              <Settings aria-hidden /> Settings
            </button>
          </>
        );
      }}
    </AvatarMenu>
  );
}
