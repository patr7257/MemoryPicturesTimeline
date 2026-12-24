"use client";

// The slim bar while casting. Phones: fixed above the bottom tab bar, with
// CastBarSpacer keeping the end of the page clear of it. From md up: under the
// top bar, in the page flow, so it covers nothing at the top of a page.
import { Cast } from "lucide-react";
import { usePathname } from "next/navigation";

import { useCast } from "@/components/cast/CastProvider";
import { Button } from "@/components/ui/button";
import { isStarting, type CastSnapshot } from "@/lib/cast/remote-core";
import { cn } from "@/lib/utils";

function showing(snapshot: CastSnapshot): string {
  const { tv } = snapshot;
  if (snapshot.problem === "away") return "The TV is showing something else";
  if (isStarting(snapshot)) return "Starting the slideshow";
  const show = tv?.show;
  if (show) {
    if (show.ended) return `Slideshow finished: ${show.title}`;
    const state = show.playing ? "" : "Paused: ";
    return `${state}${show.title}, ${show.index + 1} of ${show.count}`;
  }
  if (tv?.view?.kind === "timeline") return "Following your timeline";
  if (tv?.view?.kind === "vacation") return "Showing a vacation";
  if (tv?.view?.kind === "photo") return "Showing a photo";
  return "Connected";
}

export function CastBar() {
  const cast = useCast();
  // The timeline has its own sticky year chips and year labels right under the
  // top bar, so there the bar scrolls away instead of covering them.
  const timeline = usePathname() === "/timeline";
  if (!cast?.snapshot.sender.connected) return null;
  const { snapshot } = cast;
  const { takenOver } = snapshot;
  const device = snapshot.sender.deviceName ?? "the TV";
  return (
    <section
      aria-label="Casting"
      className={cn(
        "fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-card pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
        "md:bottom-auto md:border-t-0 md:border-b",
        timeline ? "md:static" : "md:sticky md:top-[calc(3.5rem+env(safe-area-inset-top)+1px)]",
      )}
    >
      <div
        className={cn(
          "mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-6",
          // Two rows on a phone, so the whole sentence and both buttons fit.
          takenOver && "h-28 flex-wrap content-center justify-between md:h-14 md:flex-nowrap",
        )}
      >
        <Cast className="size-5 shrink-0 text-primary" aria-hidden />
        <div
          role="status"
          className={cn("min-w-0 flex-1", takenOver && "basis-[calc(100%-2rem)] md:basis-0")}
        >
          <p className="truncate text-sm font-semibold">
            {takenOver ? `Someone else is using ${device}` : `On ${device}`}
          </p>
          {!takenOver && (
            <p className="truncate text-xs text-muted-foreground">{showing(snapshot)}</p>
          )}
        </div>
        {takenOver && (
          <Button
            type="button"
            className="h-11 px-3 md:mr-4 md:h-9 pointer-coarse:h-11"
            onClick={cast.takeOver}
          >
            Take over
          </Button>
        )}
        {(snapshot.tv?.show || snapshot.starting) && (
          <Button type="button" className="h-11 px-3 md:h-9 pointer-coarse:h-11" onClick={cast.openRemote}>
            Remote
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          className="h-11 px-3 md:h-9 pointer-coarse:h-11"
          onClick={cast.stop}
        >
          Stop casting
        </Button>
      </div>
    </section>
  );
}

export function CastBarSpacer() {
  const snapshot = useCast()?.snapshot;
  if (!snapshot?.sender.connected) return null;
  return <div aria-hidden className={cn("md:hidden", snapshot.takenOver ? "h-28" : "h-14")} />;
}
