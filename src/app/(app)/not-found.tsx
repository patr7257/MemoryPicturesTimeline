import Link from "next/link";

import { LostPage, lostAction } from "@/components/public/LostPage";

export default function NotFound() {
  return (
    <LostPage title="This page is not in the album" text="It has been removed, or it is not shared with you.">
      <Link href="/timeline" className={lostAction}>
        Back to the timeline
      </Link>
    </LostPage>
  );
}
