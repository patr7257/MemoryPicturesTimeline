import type { Metadata } from "next";

import photos from "@/lib/demo/photos.json";

export const metadata: Metadata = { title: "Photo credits" };

type Credit = { title: string; author: string; sourceUrl: string; licence: string; licenceUrl: string };

const CREDITS = Object.entries(photos as Record<string, Credit>);

// Several of the licences ask for the name, the source, the licence and a word on
// what was changed.
export default function DemoCreditsPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 pt-6 pb-8 sm:px-6 md:pb-24">
      <h1 className="font-hand text-4xl leading-none sm:text-5xl">Who took these photos</h1>
      <p className="mt-3 max-w-prose text-sm">
        The family is made up, the photos are real. They were taken by the people below, who let anyone use them. We
        made them smaller, and some screens show only a part of a photo. The captions, dates and notes are invented and
        are not theirs.
      </p>
      <ul className="mt-6 flex flex-col divide-y divide-border border-y border-border text-sm">
        {CREDITS.map(([id, c]) => (
          <li key={id} className="py-2">
            <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-block py-1 font-semibold break-words underline underline-offset-4">
              {c.title}
            </a>
            <p className="text-muted-foreground">
              {c.author},{" "}
              {c.licenceUrl ? (
                <a href={c.licenceUrl} target="_blank" rel="noopener noreferrer" className="inline-block py-1 underline underline-offset-4">
                  {c.licence}
                </a>
              ) : (
                c.licence
              )}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
