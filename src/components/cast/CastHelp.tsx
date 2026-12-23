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
  platform: CastPlatform;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="p-6">
        <DialogHeader>
          <DialogTitle className="font-hand text-3xl font-normal">No TV found</DialogTitle>
          <DialogDescription className="text-sm">
            {platform === "app"
              ? "Put the phone on the same Wi-Fi as the TV, and check that Local Network is on under Settings, Vacations."
              : "Put this device on the same Wi-Fi as the TV and try again."}
          </DialogDescription>
        </DialogHeader>
        <DialogClose render={<Button className="h-11 text-sm" />}>Close</DialogClose>
      </DialogContent>
    </Dialog>
  );
}
