"use client";

// The slim bar while casting. Phones: fixed above the bottom tab bar, with
// CastBarSpacer keeping the end of the page clear of it. From md up: under the
// top bar, in the page flow, so it covers nothing at the top of a page.
import { Cast } from "lucide-react";
import { usePathname } from "next/navigation";

import { useCast } from "@/components/cast/CastProvider";
import { Button } from "@/components/ui/button";
import type { CastSnapshot } from "@/lib/cast/remote-core";
import { cn } from "@/lib/utils";

function showing({ tv, starting }: CastSnapshot): string {
  if (starting) return "Starting the slideshow";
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
  return (
    <section
      aria-label="Casting"
      className={cn(
        "fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-border bg-card pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)]",
        "md:bottom-auto md:border-t-0 md:border-b",
        timeline ? "md:static" : "md:sticky md:top-[calc(3.5rem+env(safe-area-inset-top)+1px)]",
      )}
    >
      <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-3 sm:px-6">
        <Cast className="size-5 shrink-0 text-primary" aria-hidden />
        <div role="status" className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            On {snapshot.sender.deviceName ?? "the TV"}
          </p>
          <p className="truncate text-xs text-muted-foreground">{showing(snapshot)}</p>
        </div>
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
  return useCast()?.snapshot.sender.connected ? <div aria-hidden className="h-14 md:hidden" /> : null;
}
