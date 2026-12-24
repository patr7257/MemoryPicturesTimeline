"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { unstable_isUnrecognizedActionError, useRouter } from "next/navigation";
import { CheckCircle2, CircleAlert, ImagePlus, Loader2, RotateCw, Upload } from "lucide-react";
import { toast } from "@/lib/toast";

import { createTrip } from "@/actions/trips";
import { NO_FAMILY, NO_FAMILY_ADMIN } from "@/lib/home-family";
import type { UpgradeReason } from "@/lib/action-result";
import { parseExif, type ClientExif } from "@/lib/exif-client";
import type { PersonRef, TripOption } from "@/lib/queries";
import {
  LIST_ROWS_MAX,
  MAX_REPORTS_PER_BATCH,
  UploadTimeoutError,
  batchProgress,
  batchToast,
  describeFailure,
  progressLine,
  uploadHint,
  withTimeout,
  type ClientReport,
  type UploadStage,
  type UploadStatus,
} from "@/lib/upload-client";
import { initialTagged, needsSomeone } from "@/lib/share-rules";
import { draftError, emptyDraft } from "@/lib/vacations-view";
import { SORT_LATER, TripPicker } from "@/components/upload/TripPicker";
import { UploadAudience } from "@/components/upload/UploadAudience";
import { useUpgrade } from "@/components/upgrade/useUpgrade";
import { NewVacationSharing, useNewSharing } from "@/components/vacations/NewVacationSharing";
import type { PickerFamily } from "@/components/vacations/PeoplePicker";
import { NoFamilyNote } from "@/components/vacations/NoFamilyNote";
import { VacationFields } from "@/components/vacations/VacationFields";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FileState = {
  file: File;
  status: UploadStatus;
  message?: string;
  // The session ran out: the row links to the sign-in page.
  signIn?: boolean;
  // Kept across retries so finalize stays idempotent.
  photoId?: string;
  key?: string;
  exif?: ClientExif;
};

const CONCURRENCY = 3;

// False in the server-rendered HTML, true once this component's script runs.
// A page whose script never started keeps showing the "still loading" hint.
const noopSubscribe = () => () => {};
function useScriptReady(): boolean {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

async function serverError(res: Response): Promise<({ error: string } & UpgradeReason) | null> {
  const body = (await res.json().catch(() => null)) as { error?: string } & UpgradeReason | null;
  return body?.error ? { ...body, error: body.error } : null;
}

export function UploadForm({
  trips,
  people,
  viewerPersonId,
  families,
  isSuperAdmin,
}: {
  trips: TripOption[];
  people: PersonRef[];
  viewerPersonId: string | null;
  // The active family, or none (FamilyScope.activeOnly). It stores a new vacation.
  families?: PickerFamily[];
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const ready = useScriptReady();
  const [tripId, setTripId] = useState<string>(trips[0]?.id ?? "new");
  const byFamily = families !== undefined && families.length > 0;
  const [draft, setDraft] = useState(() =>
    byFamily
      ? { ...emptyDraft(null), personIds: initialTagged(families ?? [], people.map((p) => p.id), viewerPersonId) }
      : emptyDraft(viewerPersonId),
  );
  const familyId = families?.[0]?.id ?? "";
  const [shareWith, setShareWith] = useNewSharing(familyId);
  // The vacation created during this upload, so the select can show it.
  const [created, setCreated] = useState<TripOption | null>(null);
  const [files, setFiles] = useState<FileState[]>([]);
  const [busy, setBusy] = useState(false);
  // Opens the upgrade popup when the family's plan is full.
  const { refused, popup } = useUpgrade();
  // The photo picker is open and has not handed photos back yet. On iPhone
  // the picker converts every photo before anything arrives, which can take
  // a while for a big selection.
  const [pickerOpen, setPickerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const reportsLeft = useRef(MAX_REPORTS_PER_BATCH);

  // Closing the picker without choosing fires "cancel" (no change event).
  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    const onCancel = () => setPickerOpen(false);
    input.addEventListener("cancel", onCancel);
    return () => input.removeEventListener("cancel", onCancel);
  }, []);

  // Best effort: one log line on the server per failure, capped per batch.
  function report(r: ClientReport) {
    if (reportsLeft.current <= 0) return;
    reportsLeft.current -= 1;
    void fetch("/api/upload/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r),
      keepalive: true,
    }).catch(() => {});
  }

  function onPick(list: FileList | null) {
    setPickerOpen(false);
    if (!list) return;
    const next = Array.from(list).map<FileState>((file) => ({
      file,
      status: "queued",
    }));
    setFiles((prev) => [...prev, ...next]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function patchFile(index: number, patch: Partial<FileState>) {
    setFiles((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  async function ensureTrip(): Promise<string | null> {
    if (tripId !== "new") return tripId;
    const problem = draftError(draft);
    if (problem) {
      toast.error(problem);
      return null;
    }
    if (!familyId) {
      toast.error(byFamily ? "Pick the home family first." : isSuperAdmin ? NO_FAMILY_ADMIN : NO_FAMILY);
      return null;
    }
    try {
      const res = await withTimeout("create-trip", () =>
        createTrip({
          familyId,
          title: draft.title,
          startDate: draft.startDate,
          endDate: draft.endDate || null,
          locationName: draft.locationName || null,
          description: draft.description || null,
          personIds: draft.personIds,
          shareWith,
        }),
      );
      if (!res.ok) {
        // A refusal (say, a tag outside the viewer's families): nothing was
        // written, the form keeps its values and the error stays until dismissed.
        if (!refused(res)) toast.error(res.error, { duration: Infinity, closeButton: true });
        return null;
      }
      const id = res.id;
      setCreated({
        id,
        title: draft.title.trim(),
        startDate: draft.startDate,
        locationName: draft.locationName.trim() || null,
      });
      setTripId(id);
      return id;
    } catch (err) {
      // A page from before the latest deploy calls an action that no longer
      // exists on the server: only a reload fixes that.
      const message = unstable_isUnrecognizedActionError(err)
        ? "The app was updated. Close and reopen it (or reload the page), then try again."
        : err instanceof UploadTimeoutError
          ? `${err.message}. Check the connection and try again.`
          : "Could not create the vacation. Check the connection and try again.";
      toast.error(message);
      report({
        stage: "create-trip",
        status: null,
        message: `${message} [${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}]`,
        contentType: null,
        size: null,
      });
      return null;
    }
  }

  async function uploadOne(index: number, state: FileState, targetTripId: string): Promise<boolean> {
    let stage: UploadStage = "presign";
    // HTTP status of the step that failed; null when no answer arrived.
    let status: number | null = null;
    let fromServer: string | null = null;
    try {
      patchFile(index, { status: "uploading", message: undefined, signIn: false });

      let exif = state.exif;
      if (!exif) {
        exif = parseExif(await state.file.arrayBuffer());
        patchFile(index, { exif });
      }

      let photoId = state.photoId;
      let key = state.key;
      if (!photoId || !key) {
        const presignRes = await withTimeout("presign", (signal) =>
          fetch("/api/upload/presign", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              filename: state.file.name,
              contentType: state.file.type,
              size: state.file.size,
              ...(targetTripId === SORT_LATER ? { sortLater: true } : { tripId: targetTripId }),
            }),
            signal,
          }),
        );
        status = presignRes.status;
        if (!presignRes.ok) {
          const refusal = await serverError(presignRes);
          fromServer = refusal?.error ?? null;
          if (refusal) refused(refusal);
          throw new Error("presign refused");
        }
        const presign = (await presignRes.json()) as { photoId: string; key: string; url: string };
        photoId = presign.photoId;
        key = presign.key;
        patchFile(index, { photoId, key });

        stage = "put";
        status = null;
        const putRes = await withTimeout("put", (signal) =>
          fetch(presign.url, {
            method: "PUT",
            body: state.file,
            headers: { "Content-Type": state.file.type },
            signal,
          }),
        );
        status = putRes.status;
        if (!putRes.ok) throw new Error("storage refused");
      }

      stage = "finalize";
      status = null;
      patchFile(index, { status: "processing" });
      const finalizeRes = await withTimeout("finalize", (signal) =>
        fetch("/api/upload/finalize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            photoId,
            key,
            ...(targetTripId === SORT_LATER ? { sortLater: true } : { tripId: targetTripId }),
            takenAt: exif.takenAt,
            fileTime: new Date(state.file.lastModified).toISOString(),
            lat: exif.lat,
            lng: exif.lng,
          }),
          signal,
        }),
      );
      status = finalizeRes.status;
      if (status === 410) {
        // Original never landed in storage: restart this file from presign.
        patchFile(index, { photoId: undefined, key: undefined });
        fromServer = "Upload interrupted, press retry";
        throw new Error("original missing");
      }
      if (!finalizeRes.ok) {
        // Refused for size: the original is kept on purpose, but the retry starts at presign again.
        if (status === 413) patchFile(index, { photoId: undefined, key: undefined });
        const refusal = await serverError(finalizeRes);
        fromServer = refusal?.error ?? null;
        if (refusal) refused(refusal);
        throw new Error("finalize refused");
      }
      patchFile(index, { status: "done" });
      return true;
    } catch (err) {
      // A failed send restarts from presign on retry: the old upload URL
      // expires and finalize would only answer 410.
      if (stage === "put") patchFile(index, { photoId: undefined, key: undefined });
      const info =
        err instanceof UploadTimeoutError
          ? { message: `${err.message}. Press retry.`, signIn: false }
          : describeFailure(stage, status, fromServer);
      patchFile(index, { status: "error", message: info.message, signIn: info.signIn });
      report({
        stage,
        status,
        message: `${info.message} [${err instanceof Error ? `${err.name}: ${err.message}` : String(err)}]`,
        contentType: state.file.type || null,
        size: state.file.size,
      });
      return false;
    }
  }

  async function startUpload() {
    setBusy(true);
    reportsLeft.current = MAX_REPORTS_PER_BATCH;
    // A phone that locks its screen stops the upload: keep it awake while
    // sending (best effort, not every browser has a wake lock).
    let wake: WakeLockSentinel | null = null;
    try {
      wake = (await navigator.wakeLock?.request("screen")) ?? null;
    } catch {
      wake = null;
    }
    try {
      const targetTripId = await ensureTrip();
      if (!targetTripId) return;

      const pending = files
        .map((f, i) => ({ f, i }))
        .filter(({ f }) => f.status === "queued" || f.status === "error");

      let cursor = 0;
      let doneInBatch = 0;
      let failedInBatch = 0;
      async function worker() {
        while (cursor < pending.length) {
          const item = pending[cursor];
          cursor += 1;
          if (await uploadOne(item.i, item.f, targetTripId!)) doneInBatch += 1;
          else failedInBatch += 1;
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, pending.length) }, worker),
      );
      router.refresh();
      const summary = batchToast(doneInBatch, failedInBatch);
      if (summary) toast[summary.kind](summary.text);
      // One push per batch per trip, never per photo. Best effort. Unsorted
      // photos are seen by nobody else yet, so they push nothing.
      if (doneInBatch > 0 && targetTripId !== SORT_LATER) {
        void fetch("/api/push/photos-added", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tripId: targetTripId, count: doneInBatch }),
        }).catch(() => {});
      }
    } finally {
      void wake?.release().catch(() => {});
      setBusy(false);
    }
  }

  const tripOptions =
    created && !trips.some((t) => t.id === created.id) ? [created, ...trips] : trips;
  const queuedCount = files.filter((f) => f.status === "queued" || f.status === "error").length;
  // A big batch shows counts and a bar; only failed photos keep a row.
  const compact = files.length > LIST_ROWS_MAX;
  const progress = batchProgress(files.map((f) => f.status));
  const rows = files
    .map((f, i) => ({ f, i }))
    .filter(({ f }) => !compact || f.status === "error");
  const hint = uploadHint({ ready, fileCount: files.length, pickerOpen, busy });
  // Queued or sending photos would be lost by the version gate's automatic
  // reload (src/lib/stale-bundle.ts), so the form marks itself.
  const unsavedWork = busy || files.some((f) => f.status !== "done");

  return (
    <div className="flex flex-col gap-6" data-unsaved-work={unsavedWork ? "" : undefined}>
      <div className="flex flex-col gap-3">
        <Label htmlFor="trip">Vacation</Label>
        <TripPicker options={tripOptions} value={tripId} onChange={setTripId} disabled={busy} allowSortLater />
        {tripId === "new" && (
          <div className="flex flex-col gap-4 rounded-lg border bg-card p-4">
            <NoFamilyNote families={families} isSuperAdmin={isSuperAdmin} />
            <VacationFields
              value={draft}
              onChange={setDraft}
              people={people}
              disabled={busy}
              families={byFamily ? families : undefined}
            />
            <NewVacationSharing
              family={families?.[0]}
              people={people}
              tagged={draft.personIds}
              viewerPersonId={viewerPersonId}
              value={shareWith}
              onChange={setShareWith}
              disabled={busy}
            />
          </div>
        )}
        {tripId !== "new" && <UploadAudience target={tripId} />}
      </div>

      <div className="relative flex flex-col gap-3">
        <Label htmlFor="photos">Photos</Label>
        <input
          ref={inputRef}
          id="photos"
          type="file"
          accept="image/*"
          multiple
          className="peer sr-only"
          onClick={() => setPickerOpen(true)}
          onChange={(e) => onPick(e.target.files)}
        />
        {/* The browser's own file button cannot be styled: this label opens it. */}
        <label
          htmlFor="photos"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "h-11 cursor-pointer border-input bg-card text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foreground md:pointer-fine:h-8 md:pointer-fine:text-xs",
          )}
        >
          <ImagePlus aria-hidden />
          {files.length > 0 ? "Choose more photos" : "Choose photos"}
        </label>
      </div>

      {compact && (
        <div className="flex flex-col gap-2 rounded-lg border bg-card p-4">
          <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm">
            {busy && <Loader2 className="size-4 shrink-0 animate-spin" />}
            {progressLine(progress, busy)}
          </p>
          <div
            role="progressbar"
            aria-label="Upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress.percent}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${progress.percent}%` }} />
          </div>
          {progress.failed > 0 && (
            <p className="text-sm text-destructive">
              {progress.failed} failed (listed below). Press retry to send them again.
            </p>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <ul className="flex flex-col gap-1.5 text-sm">
          {rows.map(({ f, i }) => (
            <li key={`${f.file.name}-${i}`} className="flex items-center gap-2">
              {f.status === "done" && <CheckCircle2 className="size-4 shrink-0 text-primary" />}
              {f.status === "error" && <CircleAlert className="size-4 shrink-0 text-destructive" />}
              {(f.status === "uploading" || f.status === "processing") && (
                <Loader2 className="size-4 shrink-0 animate-spin" />
              )}
              {f.status === "queued" && <Upload className="size-4 shrink-0 text-muted-foreground" />}
              <span className="min-w-0 flex-1 truncate">{f.file.name}</span>
              {f.status === "error" ? (
                <span className="max-w-[60%] text-right text-xs text-destructive">
                  {f.message}
                  {f.signIn && (
                    <>
                      {" "}
                      <Link href="/login" className="underline">
                        Sign in
                      </Link>
                    </>
                  )}
                </span>
              ) : (
                <span className="shrink-0 text-muted-foreground">{f.status}</span>
              )}
              {f.status === "error" && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  disabled={busy}
                  onClick={() => void startUpload()}
                  aria-label="Retry"
                  className="size-11 shrink-0 md:size-7"
                >
                  <RotateCw />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2">
        <Button
          onClick={() => void startUpload()}
          // A new vacation needs at least one person (the picker says so).
          disabled={!ready || busy || queuedCount === 0 || (tripId === "new" && needsSomeone(draft.personIds))}
          size="lg"
          className="h-11 md:h-9"
        >
          {busy ? "Uploading..." : `Upload ${queuedCount || ""} photo${queuedCount === 1 ? "" : "s"}`}
        </Button>
        {hint && (
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      {popup}
    </div>
  );
}
