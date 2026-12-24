"use client";

// "Download original" in the photo viewer. A plain download link, except where
// a phone has no downloads (see src/lib/save-photo.ts): there a tap fetches the
// file and opens the share sheet, which holds "Save Image".
import { useEffect, useRef, useState, type MouseEvent } from "react";
import { Download, Loader2 } from "lucide-react";

import { useDemo } from "@/components/demo/DemoProvider";
import { Button } from "@/components/ui/button";
import { imgUrl } from "@/lib/img-url";
import { photoFileName, savesThroughShareSheet, shareFailure } from "@/lib/save-photo";
import { toast } from "@/lib/toast";

const FAILED = "Could not save the photo";

export function SavePhotoButton({
  photoId,
  takenAt,
  className,
}: {
  photoId: string;
  takenAt: Date | null;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  // Fetched, but the sheet wants a fresh tap.
  const [ready, setReady] = useState<File | null>(null);
  const fetching = useRef<AbortController | null>(null);
  useEffect(() => () => fetching.current?.abort(), []);
  // The example's stock photos are not handed out.
  const inDemo = useDemo() !== null;

  async function share(file: File) {
    if (!navigator.canShare?.({ files: [file] })) {
      toast.error(FAILED);
      return;
    }
    try {
      await navigator.share({ files: [file] });
      setReady(null);
    } catch (err) {
      const why = shareFailure(err);
      setReady(why === "retry" ? file : null);
      if (why === "failed") toast.error(FAILED);
    }
  }

  async function onClick(e: MouseEvent) {
    if (!savesThroughShareSheet(window as never, navigator as Navigator & { standalone?: boolean })) return;
    e.preventDefault();
    if (busy) return;
    if (ready) {
      await share(ready);
      return;
    }
    const abort = new AbortController();
    fetching.current = abort;
    setBusy(true);
    try {
      const res = await fetch(imgUrl(photoId, "orig"), { signal: abort.signal });
      if (!res.ok) throw new Error("fetch failed");
      const blob = await res.blob();
      const type = blob.type || "image/jpeg";
      await share(new File([blob], photoFileName(takenAt, type), { type }));
    } catch {
      if (!abort.signal.aborted) toast.error(FAILED);
    } finally {
      setBusy(false);
    }
  }

  if (inDemo) return null;

  return (
    <>
      <Button
        variant="ghost"
        className={className}
        nativeButton={false}
        aria-busy={busy}
        render={
          <a
            href={imgUrl(photoId, "orig")}
            download
            aria-label="Download original"
            style={{ WebkitTouchCallout: "none" }}
            onClick={onClick}
          />
        }
      >
        {busy ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />}
      </Button>
      {ready && (
        <Button
          className="absolute bottom-full left-1/2 z-10 min-h-11 -translate-x-1/2 rounded-full px-5 text-sm shadow-lg sm:[@media(max-height:500px)]:right-full sm:[@media(max-height:500px)]:bottom-14 sm:[@media(max-height:500px)]:left-auto sm:[@media(max-height:500px)]:mr-2 sm:[@media(max-height:500px)]:translate-x-0"
          onClick={() => void share(ready)}
        >
          <Download data-icon="inline-start" />
          Ready, tap to save
        </Button>
      )}
    </>
  );
}
