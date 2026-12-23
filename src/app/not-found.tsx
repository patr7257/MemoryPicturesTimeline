import type { Metadata } from "next";
import Link from "next/link";

import { LostPage, lostAction } from "@/components/public/LostPage";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <LostPage title="This page is not in the album" text="The address is wrong, or the page has been removed.">
      {/* "/" suits everyone: the timeline when signed in, else the front page or the login. */}
      <Link href="/" className={lostAction}>
        Back to the start
      </Link>
    </LostPage>
  );
}
