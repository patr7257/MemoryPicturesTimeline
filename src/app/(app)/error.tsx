"use client";

import { LostPage, lostAction, lostSecondAction } from "@/components/public/LostPage";

export default function ErrorPage({ unstable_retry }: { error: Error; unstable_retry: () => void }) {
  return (
    <LostPage title="Something went wrong" text="The page could not be shown. Try again in a moment.">
      <button type="button" onClick={() => unstable_retry()} className={lostAction}>
        Try again
      </button>
      {/* A full load on purpose: it starts over with a clean page after a crash. */}
      <a href="/timeline" className={lostSecondAction}>
        Back to the timeline
      </a>
    </LostPage>
  );
}
