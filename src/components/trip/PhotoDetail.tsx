"use client";

// Full-screen photo view shown as a postcard. Built on Dialog (focus trap,
// Escape, focus returns to what opened it). The card has two faces that turn
// in 3D around the vertical axis (CSS transforms only): the photo (front) and
// the handwritten back with caption, notes and stamp. Reduced motion gets a
// cross-fade instead. The face you are on is kept while browsing. Previous and
// next, swipe, download and delete live outside the card so they work on both
// faces and never fight it. Opening a photo enters browser fullscreen (iPhone
// Safari has none: the view already covers the screen there), and leaving
// fullscreen (Escape) closes the photo.
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, RotateCw, Trash2, X } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { toast } from "@/lib/toast";

import { deletePhoto } from "@/actions/photos";
import { CastButton } from "@/components/cast/CastButton";
import { usePhotoCastView } from "@/components/cast/useCastPageViews";
import { AccountNeededSheet } from "@/components/demo/AccountNeededSheet";
import { useDemo } from "@/components/demo/DemoProvider";
import { PostcardBack, type PostcardBackState } from "@/components/trip/PostcardBack";
import { PostcardFront } from "@/components/trip/PostcardFront";
import { SavePhotoButton } from "@/components/trip/SavePhotoButton";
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
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { CommentView } from "@/lib/comment-queries";
import { imgUrl } from "@/lib/img-url";
import { useXpEvent } from "@/lib/passport/report";
import type { TripPhotoView } from "@/lib/photo-queries";
import { isZoomed, swipeStep, type TouchPoint } from "@/lib/photo-gesture";
import { nearestLocated, pickerStart } from "@/lib/photo-location";
import { flipFace, shortcutFor, type Face } from "@/lib/postcard";
import { cn } from "@/lib/utils";

export type PhotoDetailProps = {
  tripId: string;
  // Shown on the postcard's address lines when given.
  tripName?: string | null;
  // In display order; prev/next walk this list.
  photos: TripPhotoView[];
  // Index into photos, or null when closed.
  index: number | null;
  onIndexChange: (index: number | null) => void;
  // Every comment of the vacation; the photo's own are picked out here.
  comments: CommentView[];
  onCommentAdded: (comment: CommentView) => void;
  onCommentDeleted: (commentId: string) => void;
  onCaptionChanged: (photoId: string, caption: string | null) => void;
  onTakenAtChanged: (photoId: string, takenAt: Date | null) => void;
  onLocationChanged: (
    photoId: string,
    loc: { lat: number; lng: number; city: string | null; country: string | null; locationInferred: boolean },
  ) => void;
  // The vacation's pin: where the location picker opens when no photo nearby has one.
  tripPin?: { lat: number | null; lng: number | null } | null;
  // Deleted, or moved to another vacation: either way it leaves this list.
  onPhotoDeleted: (photoId: string) => void;
};

// The turn passes its edge-on point this long after it starts.
const TURN_EDGE_MS = 100;
const IDLE: PostcardBackState = { dirty: false, editing: false };
// Where to go once the "discard unsaved text?" question is answered.
type Pending = { to: number | null } | null;

export function PhotoDetail({
  tripId,
  tripName,
  photos,
  index,
  onIndexChange,
  comments,
  onCommentAdded,
  onCommentDeleted,
  onCaptionChanged,
  onTakenAtChanged,
  onLocationChanged,
  tripPin = null,
  onPhotoDeleted,
}: PhotoDetailProps) {
  const open = index !== null && index >= 0 && index < photos.length;
  const photo = open ? photos[index] : null;
  const reduced = useReducedMotion() ?? false;
  usePhotoCastView(photo?.id ?? null);

  const [face, setFace] = useState<Face>("front");
  useXpEvent("postcard_turned", { when: open && face === "back" });
  const [wasOpen, setWasOpen] = useState(open);
  // The photo the view was opened on: focus goes back to its tile.
  const [openedId, setOpenedId] = useState(photo?.id ?? null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (photo) {
      setFace("front");
      setOpenedId(photo.id);
    }
  }

  const [draft, setDraft] = useState<PostcardBackState>(IDLE);
  const [discard, setDiscard] = useState<Pending>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, startDelete] = useTransition();
  // In the example every edit button asks for an account. The sheet is a child of
  // this dialog: opened from outside it, a tap on it would close the photo.
  const inDemo = useDemo() !== null;
  const [asking, setAsking] = useState(false);
  // Any open editor (the location map included) holds the arrow keys and F.
  const blocked = asking || deleteOpen || discard !== null || draft.editing;

  const near = photo ? nearestLocated(photos, photo.id) : null;
  const nearbyLocation =
    near && near.lat !== null && near.lng !== null
      ? { lat: near.lat, lng: near.lng, label: near.city || "a nearby photo" }
      : null;

  const touch = useRef<TouchPoint | null>(null);
  const [popupEl, setPopupEl] = useState<HTMLDivElement | null>(null);
  const turnButton = useRef<HTMLButtonElement>(null);

  // Leaving the photo (or closing) asks first when text would be lost.
  const leave = (to: number | null) => {
    if (draft.dirty) setDiscard({ to });
    else onIndexChange(to);
  };

  const go = (delta: number) => {
    if (index === null) return;
    const next = index + delta;
    if (next >= 0 && next < photos.length) leave(next);
  };

  const flip = () => setFace((f) => flipFace(f));

  // F flips, arrows browse; never while typing or while a question is open.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      // Another dialog on top (casting, a picker) has the keys to itself.
      const layer = t?.closest?.("[role=dialog],[role=alertdialog]");
      if (layer && layer !== popupEl) return;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      const action = shortcutFor({
        key: e.key,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        typing,
        blocked,
      });
      if (!action) return;
      if (action === "flip") {
        e.preventDefault();
        setFace((f) => flipFace(f));
        return;
      }
      if (index === null) return;
      const next = index + (action === "next" ? 1 : -1);
      if (next < 0 || next >= photos.length) return;
      if (draft.dirty) setDiscard({ to: next });
      else onIndexChange(next);
    }
    // Capture: the dialog stops arrow keys before they bubble up here.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, blocked, index, photos.length, draft.dirty, onIndexChange, popupEl]);

  // After a turn, focus must not be stranded on the face that just went inert.
  useEffect(() => {
    if (!open) return;
    const active = document.activeElement;
    // A click on the card's paper puts it on the dialog itself.
    if (!active || active === popupEl || !popupEl?.contains(active) || active.closest("[inert]")) {
      turnButton.current?.focus({ preventScroll: true });
    }
  }, [face, open, popupEl]);

  // The on-screen keyboard shrinks the visual viewport, not the layout one.
  // Track it so the card, the text box and Save stay above the keyboard.
  useEffect(() => {
    const vv = window.visualViewport;
    const el = popupEl;
    if (!open || !vv || !el) return;
    function fit() {
      // Pinch zoom shrinks the visual viewport too; the card stays put then.
      if (!el || !vv || isZoomed(vv.scale)) return;
      el.style.height = `${vv.height}px`;
      el.style.top = `${vv.offsetTop}px`;
    }
    fit();
    vv.addEventListener("resize", fit);
    vv.addEventListener("scroll", fit);
    return () => {
      vv.removeEventListener("resize", fit);
      vv.removeEventListener("scroll", fit);
    };
  }, [open, popupEl]);

  // Always fullscreen: enter on open (still inside the click that opened it),
  // leave on close. Refused or unsupported: the view covers the screen anyway.
  const enteredFullscreen = useRef(false);
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    if (!document.fullscreenElement && document.fullscreenEnabled && typeof root.requestFullscreen === "function") {
      root
        .requestFullscreen()
        .then(() => {
          enteredFullscreen.current = true;
        })
        .catch(() => {});
    }
    return () => {
      if (enteredFullscreen.current && document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      enteredFullscreen.current = false;
    };
  }, [open]);

  // The browser takes Escape to leave fullscreen and never passes it on, so
  // leaving fullscreen is how Escape closes the photo.
  useEffect(() => {
    if (!open) return;
    function onChange() {
      if (document.fullscreenElement || !enteredFullscreen.current) return;
      enteredFullscreen.current = false;
      if (draft.dirty) setDiscard({ to: null });
      else onIndexChange(null);
    }
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [open, draft.dirty, onIndexChange]);

  // Warm the neighbours so stepping through feels instant.
  useEffect(() => {
    if (index === null) return;
    for (const i of [index - 1, index + 1]) {
      const p = photos[i];
      if (p) new Image().src = imgUrl(p.id, 1200);
    }
  }, [index, photos]);

  function remove() {
    if (!photo) return;
    const id = photo.id;
    startDelete(async () => {
      try {
        await deletePhoto(id);
        toast.success("Photo deleted");
        setDeleteOpen(false);
        onPhotoDeleted(id);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not delete the photo");
        setDeleteOpen(false);
      }
    });
  }

  const front = face === "front";
  // The hidden face is also made invisible, at the edge-on point of the turn:
  // WebKit can paint it over the photo in spite of backface-visibility.
  const faceStyle = (shown: boolean) => ({
    backfaceVisibility: "hidden" as const,
    WebkitBackfaceVisibility: "hidden" as const,
    visibility: shown ? ("visible" as const) : ("hidden" as const),
    opacity: reduced ? (shown ? 1 : 0) : undefined,
    transition: reduced
      ? `opacity 250ms ease, visibility 0s ${shown ? 0 : 250}ms`
      : `visibility 0s ${TURN_EDGE_MS}ms`,
  });
  const iconBtn =
    "size-11 shrink-0 bg-white/10 text-white hover:bg-white/20 hover:text-white disabled:opacity-30";

  return (
    <Dialog
      open={open}
      onOpenChange={(o, details) => {
        if (o) return;
        // Escape ends an edit first; it never closes the dialog mid-edit.
        if (details.reason === "escape-key" && draft.editing) {
          details.cancel();
          return;
        }
        if (draft.dirty) {
          details.cancel();
          setDiscard({ to: null });
          return;
        }
        onIndexChange(null);
      }}
    >
      <DialogContent
        ref={setPopupEl}
        showCloseButton={false}
        finalFocus={() => document.querySelector<HTMLElement>(`[data-photo-tile="${openedId}"]`)}
        className="top-0 left-0 flex h-dvh max-h-none w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden bg-neutral-950 p-0 pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] ring-0 [--focus:white] motion-reduce:animate-none sm:max-w-none"
      >
        {photo && index !== null && (
          // On a phone held sideways the card takes the full height and the
          // controls move to its sides.
          <div className="relative flex min-h-0 flex-1 flex-col">
            <DialogTitle className="sr-only">
              Photo {index + 1} of {photos.length}
            </DialogTitle>

            <div className="flex shrink-0 items-center justify-between gap-2 px-2 pt-2 pb-1 sm:px-4 sm:[@media(max-height:500px)]:absolute sm:[@media(max-height:500px)]:inset-x-0 sm:[@media(max-height:500px)]:top-0 sm:[@media(max-height:500px)]:items-start sm:[@media(max-height:500px)]:px-2">
              <p className="bg-white/10 px-3 py-1 text-xs text-white sm:[@media(max-height:500px)]:w-12 sm:[@media(max-height:500px)]:rounded-md sm:[@media(max-height:500px)]:px-1 sm:[@media(max-height:500px)]:text-center">
                {index + 1} / {photos.length}
              </p>
              <div className="ml-auto flex items-center gap-2 sm:[@media(max-height:500px)]:flex-col-reverse sm:[@media(max-height:500px)]:gap-1">
                <CastButton iconOnly className={cn(iconBtn, "px-0 md:h-11 md:px-0")} />
                <DialogClose
                  render={<Button variant="ghost" className={iconBtn} />}
                  aria-label="Close photo"
                >
                  <X className="size-5" />
                </DialogClose>
              </div>
            </div>

            <div
              className="relative flex min-h-0 flex-1 items-center justify-center px-2 py-1 sm:px-6 md:px-20 sm:[@media(max-height:500px)]:px-16 sm:[@media(max-height:500px)]:py-2"
              onTouchStart={(e) => {
                const t = e.touches[0];
                const target = e.target as HTMLElement;
                touch.current = e.touches.length > 1 || target.closest("textarea,input")
                  ? null
                  : { x: t.clientX, y: t.clientY };
              }}
              onTouchEnd={(e) => {
                const start = touch.current;
                touch.current = null;
                if (!start) return;
                const t = e.changedTouches[0];
                const step = swipeStep(start, { x: t.clientX, y: t.clientY }, window.visualViewport?.scale);
                if (step !== 0) go(step);
              }}
            >
              {/* Wide screens: previous and next at the sides, as photo viewers do. */}
              <Button
                variant="ghost"
                className={cn(iconBtn, "absolute top-1/2 left-4 hidden size-14 -translate-y-1/2 rounded-full md:inline-flex sm:[@media(max-height:500px)]:top-auto sm:[@media(max-height:500px)]:bottom-2 sm:[@media(max-height:500px)]:left-2 sm:[@media(max-height:500px)]:inline-flex sm:[@media(max-height:500px)]:size-11 sm:[@media(max-height:500px)]:translate-y-0 sm:[@media(max-height:500px)]:rounded-none")}
                onClick={() => go(-1)}
                disabled={index === 0}
                aria-label="Previous photo"
              >
                <ChevronLeft className="size-8" />
              </Button>
              <Button
                variant="ghost"
                className={cn(iconBtn, "absolute top-1/2 right-4 hidden size-14 -translate-y-1/2 rounded-full md:inline-flex sm:[@media(max-height:500px)]:hidden")}
                onClick={() => go(1)}
                disabled={index === photos.length - 1}
                aria-label="Next photo"
              >
                <ChevronRight className="size-8" />
              </Button>
              {/* Keyed so a new photo fades in; the perspective lives on the parent. */}
              <div
                key={photo.id}
                className="h-full max-h-full w-full animate-in fade-in-0 duration-200 motion-reduce:animate-none md:[@media(min-height:501px)]:aspect-[3/2] md:[@media(min-height:501px)]:h-auto md:[@media(min-height:501px)]:w-[min(100%,calc((100dvh-8rem)*1.5))]"
                style={{ perspective: "1800px" }}
              >
                <div
                  className="relative h-full w-full"
                  style={{
                    transformStyle: "preserve-3d",
                    transform: reduced ? undefined : `rotateY(${front ? 0 : 180}deg)`,
                    transition: reduced ? undefined : "transform 700ms cubic-bezier(0.2, 0.7, 0.2, 1)",
                  }}
                >
                  <div
                    inert={!front}
                    aria-hidden={!front}
                    className="absolute inset-0 overflow-hidden rounded-sm shadow-2xl [--focus:var(--foreground)]"
                    style={faceStyle(front)}
                  >
                    <PostcardFront photo={photo} onTurn={flip} />
                  </div>
                  <div
                    inert={front}
                    aria-hidden={front}
                    className="absolute inset-0 overflow-hidden rounded-sm bg-[oklch(0.965_0.03_85)] shadow-2xl [--focus:var(--foreground)]"
                    style={{
                      ...faceStyle(!front),
                      transform: reduced ? undefined : "rotateY(180deg)",
                    }}
                  >
                    <PostcardBack
                      key={photo.id}
                      tripId={tripId}
                      tripName={tripName}
                      photo={photo}
                      comments={comments.filter((c) => c.photoId === photo.id)}
                      onCommentAdded={onCommentAdded}
                      onCommentDeleted={onCommentDeleted}
                      onCaptionChanged={onCaptionChanged}
                      onTakenAtChanged={onTakenAtChanged}
                      onLocationChanged={onLocationChanged}
                      nearbyLocation={nearbyLocation}
                      pickerStart={pickerStart(photo, nearbyLocation, tripPin)}
                      onStateChange={setDraft}
                      onTurn={flip}
                      onMoved={onPhotoDeleted}
                      ask={inDemo ? () => setAsking(true) : null}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="relative flex shrink-0 flex-wrap items-center justify-center gap-1.5 px-2 pt-1 pb-3 max-[360px]:gap-1 sm:gap-2 sm:[@media(max-height:500px)]:absolute sm:[@media(max-height:500px)]:right-0 sm:[@media(max-height:500px)]:bottom-0 sm:[@media(max-height:500px)]:flex-col sm:[@media(max-height:500px)]:gap-1 sm:[@media(max-height:500px)]:pt-0 sm:[@media(max-height:500px)]:pb-2">
              <Button
                variant="ghost"
                className={`${iconBtn} md:hidden sm:[@media(max-height:500px)]:hidden`}
                onClick={() => go(-1)}
                disabled={index === 0}
                aria-label="Previous photo"
              >
                <ChevronLeft className="size-6" />
              </Button>
              <Button
                ref={turnButton}
                className="min-h-11 px-4 max-[360px]:px-3 sm:[@media(max-height:500px)]:size-11 sm:[@media(max-height:500px)]:px-0!"
                onClick={flip}
                aria-keyshortcuts="F"
              >
                <RotateCw data-icon="inline-start" />
                <span className="sm:[@media(max-height:500px)]:sr-only">{front ? "Turn over" : "Show photo"}</span>
              </Button>
              <SavePhotoButton
                key={photo.id}
                photoId={photo.id}
                takenAt={photo.takenAt}
                className={iconBtn}
              />
              {photo.canManage && (
                <Button
                  variant="ghost"
                  className={`${iconBtn} text-red-200 hover:text-red-100`}
                  onClick={() => (inDemo ? setAsking(true) : setDeleteOpen(true))}
                  aria-label="Delete photo"
                >
                  <Trash2 className="size-5" />
                </Button>
              )}
              <Button
                variant="ghost"
                className={`${iconBtn} md:hidden sm:[@media(max-height:500px)]:inline-flex`}
                onClick={() => go(1)}
                disabled={index === photos.length - 1}
                aria-label="Next photo"
              >
                <ChevronRight className="size-6" />
              </Button>
            </div>
          </div>
        )}

        {inDemo && <AccountNeededSheet open={asking} onOpenChange={setAsking} />}

        <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this photo?</AlertDialogTitle>
              <AlertDialogDescription>
                The photo and its notes are removed for everyone. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="min-h-11 sm:min-h-8" disabled={deleting}>
                Keep it
              </AlertDialogCancel>
              <Button
                variant="destructive"
                className="min-h-11 sm:min-h-8"
                onClick={remove}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete photo"}
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        <AlertDialog open={discard !== null} onOpenChange={(o) => !o && setDiscard(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Discard what you wrote?</AlertDialogTitle>
              <AlertDialogDescription>
                You have text that is not saved yet. Leaving this photo throws it away.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="min-h-11 sm:min-h-8">Keep writing</AlertDialogCancel>
              <Button
                variant="destructive"
                className="min-h-11 sm:min-h-8"
                onClick={() => {
                  const to = discard?.to ?? null;
                  setDiscard(null);
                  setDraft(IDLE);
                  onIndexChange(to);
                }}
              >
                Discard
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </DialogContent>
    </Dialog>
  );
}
