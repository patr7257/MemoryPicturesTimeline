import type { Metadata } from "next";

import { DemoCard } from "@/components/demo/DemoCard";
import { DemoLinks } from "@/components/demo/DemoLinks";
import { DemoNav } from "@/components/demo/DemoNav";
import { DemoProvider } from "@/components/demo/DemoProvider";
import { DemoStrip } from "@/components/demo/DemoStrip";
import { UpdateBanner } from "@/components/site/UpdateBanner";
import { DEMO_PEOPLE } from "@/lib/demo/data";
import { demoFamily } from "@/lib/demo/views";
import { resolvePersonColors } from "@/lib/person-colors";

export const metadata: Metadata = {
  title: { default: "Example", template: "%s (example) | Vacation Timeline" },
  description: "Look around in the vacations of a made-up family.",
  // Stays out of search engines, also when the front page is opened up to them.
  robots: { index: false, follow: false },
};

// The app's real screens with a made-up family, for anyone without an account.
// Built ahead of time: no session, no database, nothing to write to. What may be
// imported from here is checked by import-guard.test.ts.
export default function DemoLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const color = resolvePersonColors(DEMO_PEOPLE)[DEMO_PEOPLE[0].id];
  return (
    <DemoProvider>
      <DemoLinks>
        {/* The first person is the visitor's own, as in the passport. */}
        <DemoNav viewer={{ name: DEMO_PEOPLE[0].name, color, family: demoFamily().name }} />
        {/* Phones: clear the bottom bar, as in the app's own layout. */}
        <div
          data-app
          className="pr-[env(safe-area-inset-right)] pb-[calc(4rem+env(safe-area-inset-bottom))] pl-[env(safe-area-inset-left)] md:pb-[env(safe-area-inset-bottom)]"
        >
          <DemoStrip family={demoFamily().name.replace(/^The /, "the ")} />
          {children}
          <DemoCard />
        </div>
        <UpdateBanner />
      </DemoLinks>
    </DemoProvider>
  );
}
