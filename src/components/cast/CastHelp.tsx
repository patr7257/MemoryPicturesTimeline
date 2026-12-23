"use client";

// Why a tap found no TV. In the app the usual cause is the local network
// permission, which iOS never asks for a second time.
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { CastPlatform } from "@/lib/cast/sender";

export function CastHelp({
  platform,
  open,
  onOpenChange,
}: {
  // null: this browser cannot cast at all.
  platform: CastPlatform | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="p-6">
        <DialogHeader>
          <DialogTitle className="font-hand text-3xl font-normal">{platform ? "No TV found" : "Not from this browser"}</DialogTitle>
          <DialogDescription className="text-sm">
            {platform === "app"
              ? "Put the phone on the same Wi-Fi as the TV, and check that Local Network is on under Settings, Vacations."
              : platform === "browser"
                ? "Put this device on the same Wi-Fi as the TV and try again."
                : "To show your photos on a TV with Chromecast or Google TV, use the Vacation Timeline app on an iPhone, or Chrome on a computer or an Android phone."}
          </DialogDescription>
        </DialogHeader>
        <DialogClose render={<Button className="h-11 text-sm" />}>Close</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
