"use client";

// The Unsorted page: a grid of photos without a vacation. A tap selects; the
// bar under the grid moves the selection into a vacation or deletes it.
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, FolderInput, Trash2 } from "lucide-react";
import { toast } from "@/lib/toast";

import { deletePhoto, movePhotos } from "@/actions/photos";
import { TripPicker } from "@/components/upload/TripPicker";
import { useUpgrade } from "@/components/upgrade/useUpgrade";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { imgUrl } from "@/lib/img-url";
import type { TripOption } from "@/lib/queries";
import type { UnsortedPhoto } from "@/lib/unsorted-queries";
import { cn } from "@/lib/utils";

export function UnsortedGrid({ photos, trips }: { photos: UnsortedPhoto[]; trips: TripOption[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [moveOpen, setMoveOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [target, setTarget] = useState("");
  const [pending, startPending] = useTransition();
  const { refused, popup } = useUpgrade();

  // Rows the server no longer sends (moved or deleted) drop out of the selection.
  const live = new Set(photos.map((p) => p.id));
  const chosen = [...selected].filter((id) => live.has(id));

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function move() {
    if (!target) return;
    startPending(async () => {
      const res = await movePhotos(chosen, target);
      if (!res.ok) {
        if (!refused(res)) toast.error(res.error);
        return;
      }
      toast.success(`Moved ${res.moved} ${res.moved === 1 ? "photo" : "photos"}`);
      setMoveOpen(false);
      setSelected(new Set());
      router.refresh();
    });
  }

  function remove() {
    startPending(async () => {
      let failed = 0;
      for (const id of chosen) {
        try {
          await deletePhoto(id);
        } catch {
          failed += 1;
        }
      }
      if (failed > 0) toast.error(`${failed} could not be deleted`);
      else toast.success("Deleted");
      setDeleteOpen(false);
      setSelected(new Set());
      router.refresh();
    });
  }

  if (photos.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <p className="font-hand text-3xl text-muted-foreground">Nothing waiting to be sorted.</p>
        <Button className="min-h-11 px-4" nativeButton={false} render={<Link href="/upload" />}>
          Upload images
        </Button>
      </div>
    );
  }

  const n = chosen.length;
  return (
    <div className="flex flex-col gap-4 pb-28">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-muted-foreground">
          {photos.length} {photos.length === 1 ? "photo" : "photos"}
        </span>
        <Button variant="outline" className="min-h-11 md:min-h-8" onClick={() => setSelected(new Set(live))}>
          Select all
        </Button>
        {n > 0 && (
          <Button variant="ghost" className="min-h-11 md:min-h-8" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        )}
      </div>

      <ul aria-label="Unsorted photos" className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 md:grid-cols-6">
        {photos.map((p, i) => {
          const on = selected.has(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={on}
                aria-label={`Photo ${i + 1}`}
                onClick={() => toggle(p.id)}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-sm bg-muted",
                  on && "ring-4 ring-primary ring-inset",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imgUrl(p.id, 400)}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className={cn("size-full object-cover", on && "opacity-80")}
                />
                {on && (
                  <span className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <Check className="size-4" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>

      {n > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-4 md:bottom-[calc(1.5rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2 border bg-card px-3 py-2 shadow-lg">
            <span className="px-1 text-sm">{n} selected</span>
            <Button className="min-h-11 md:min-h-8" onClick={() => setMoveOpen(true)} disabled={pending}>
              <FolderInput data-icon="inline-start" />
              Move to vacation
            </Button>
            <Button
              variant="ghost"
              className="min-h-11 text-destructive md:min-h-8"
              onClick={() => setDeleteOpen(true)}
              disabled={pending}
              aria-label="Delete selected"
            >
              <Trash2 />
            </Button>
          </div>
        </div>
      )}

      <Dialog open={moveOpen} onOpenChange={setMoveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Move {n} {n === 1 ? "photo" : "photos"} to a vacation
            </DialogTitle>
          </DialogHeader>
          <TripPicker options={trips} value={target} onChange={setTarget} allowNew={false} label="Move to" disabled={pending} />
          <DialogFooter>
            <Button className="min-h-11 md:min-h-8" onClick={move} disabled={!target || pending}>
              {pending ? "Moving..." : "Move"}
            </Button>
          </DialogFooter>
          {popup}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete {n} {n === 1 ? "photo" : "photos"}?
            </AlertDialogTitle>
            <AlertDialogDescription>They are removed for good. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11 sm:min-h-8" disabled={pending}>
              Keep them
            </AlertDialogCancel>
            <Button variant="destructive" className="min-h-11 sm:min-h-8" onClick={remove} disabled={pending}>
              {pending ? "Deleting..." : "Delete"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
