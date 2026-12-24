"use client";

// The remote for a slideshow on the TV: full screen on phones, a dialog from
// sm up. Everything it shows comes from the TV's last state.
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, Square, X } from "lucide-react";

import { PROBLEMS, type CastApi } from "@/components/cast/CastProvider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { isStarting } from "@/lib/cast/remote-core";
import { imgUrl } from "@/lib/img-url";

export function CastRemote({
  api,
  open,
  onOpenChange,
}: {
  api: CastApi;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { snapshot } = api;
  const starting = isStarting(snapshot);
  const show = starting ? null : (snapshot.tv?.show ?? null);
  const step = "size-14 rounded-full";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh max-h-none max-w-none translate-x-0 translate-y-0 flex-col gap-4 overflow-y-auto pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:top-1/2 sm:left-1/2 sm:h-auto sm:max-h-[calc(100dvh-4rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <DialogTitle className="font-hand text-3xl font-normal break-words">
              {show?.title || "Slideshow"}
            </DialogTitle>
            <DialogDescription className="text-sm">
              On {snapshot.sender.deviceName ?? "the TV"}. You can lock the phone, it keeps playing.
            </DialogDescription>
          </div>
          <DialogClose
            render={<Button variant="ghost" className="size-11 shrink-0" />}
            aria-label="Close remote"
          >
            <X className="size-5" />
          </DialogClose>
        </div>

        <div className="flex min-h-0 flex-1 items-center justify-center sm:min-h-64 sm:flex-none">
          {show?.photoId ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={show.photoId}
              src={imgUrl(show.photoId, 400)}
              alt={`Now on the TV: ${show.title}`}
              className="max-h-64 max-w-full object-contain shadow-[0_2px_8px_var(--paper-shadow)]"
            />
          ) : (
            <p role="status" className="text-center text-sm text-muted-foreground">
              {starting
                ? "Starting the slideshow..."
                : snapshot.problem
                  ? PROBLEMS[snapshot.problem]
                  : "No slideshow is running on the TV."}
            </p>
          )}
        </div>

        {show && snapshot.problem === "away" && (
          <p className="text-center text-sm text-destructive">{PROBLEMS.away}</p>
        )}

        {show && (
          <div className="flex flex-col items-center gap-4">
            <p className="text-sm tabular-nums" aria-live="polite">
              {show.ended ? "The slideshow is over" : `${show.index + 1} of ${show.count}`}
            </p>
            {show.ended ? (
              <Button type="button" className="h-14 w-full text-base" onClick={() => api.control("replay")}>
                <RotateCcw /> Replay
              </Button>
            ) : (
              <div className="flex items-center justify-center gap-6">
                <Button
                  type="button"
                  variant="outline"
                  className={step}
                  aria-label="Previous"
                  disabled={show.index === 0}
                  onClick={() => api.control("previous")}
                >
                  <ChevronLeft className="size-6" />
                </Button>
                <Button
                  type="button"
                  className="size-16 rounded-full"
                  aria-label={show.playing ? "Pause" : "Play"}
                  onClick={() => api.control(show.playing ? "pause" : "resume")}
                >
                  {show.playing ? <Pause className="size-7" /> : <Play className="size-7" />}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className={step}
                  aria-label="Next"
                  onClick={() => api.control("next")}
                >
                  <ChevronRight className="size-6" />
                </Button>
              </div>
            )}
          </div>
        )}

        {(show || starting) && (
          <Button
            type="button"
            variant="outline"
            className="h-11 w-full shrink-0 text-sm"
            onClick={() => {
              api.control("stop");
              onOpenChange(false);
            }}
          >
            <Square /> Stop slideshow
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
