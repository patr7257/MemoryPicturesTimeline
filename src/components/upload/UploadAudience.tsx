"use client";

// One line under the chosen vacation: who will see the photos, with the button
// that changes it. The photos follow their vacation, so there is nothing else
// to choose here.
import { useEffect, useState } from "react";

import { loadTripSharing } from "@/actions/trips";
import { ShareWithPeople } from "@/components/trip/ShareWithPeople";
import type { TripSharing } from "@/lib/share-rules";
import { SORT_LATER } from "./TripPicker";

export function UploadAudience({ target }: { target: string }) {
  if (target === SORT_LATER) {
    return (
      <p className="text-sm text-muted-foreground">
        Not shared with your family: only you and the people who run the site can see these photos until you move them into
        a vacation.
      </p>
    );
  }
  // Keyed, so another vacation never shows the line of the one before.
  return <TripAudience key={target} tripId={target} />;
}

function TripAudience({ tripId }: { tripId: string }) {
  const [sharing, setSharing] = useState<TripSharing | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true;
    loadTripSharing(tripId).then(
      (loaded) => {
        if (live) setSharing(loaded);
      },
      // Without the line the upload works all the same.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [tripId, round]);

  return (
    <div className="flex min-h-11 items-center sm:min-h-8">
      {sharing?.canShare && (
        <ShareWithPeople tripId={tripId} sharing={sharing} onSaved={() => setRound((n) => n + 1)} />
      )}
      {sharing && !sharing.canShare && (
        <p className="text-sm text-muted-foreground">Everyone who can see this vacation will see the photos.</p>
      )}
    </div>
  );
}
