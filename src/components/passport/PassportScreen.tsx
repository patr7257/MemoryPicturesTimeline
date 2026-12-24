"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { PassportView } from "@/lib/passport/types";
import { cn } from "@/lib/utils";
import { Book } from "./Book";
import { FamilyTab } from "./FamilyTab";
import { buildPages, parsePage } from "./pages";
import { RankBar } from "./RankBar";
import { RanksTab } from "./RanksTab";
import { planReveal, readPassportMemory, writePassportMemory } from "./seen";

const TABS = [
  { key: "passport", label: "Passport" },
  { key: "ranks", label: "Ranks" },
  { key: "family", label: "Family" },
] as const;
type TabKey = (typeof TABS)[number]["key"];

const parseTab = (value: string | null): TabKey => TABS.find((t) => t.key === value)?.key ?? "passport";

// Into the address without a request, so Back from a vacation returns here.
function keepInAddress(name: string, value: string | null) {
  const params = new URLSearchParams(window.location.search);
  if ((params.get(name) ?? null) === value) return;
  if (value === null) params.delete(name);
  else params.set(name, value);
  const query = params.toString();
  window.history.replaceState(null, "", query ? `${window.location.pathname}?${query}` : window.location.pathname);
}

const openTab = (next: string) => keepInAddress("tab", next === "passport" ? null : next);
const openRanks = () => openTab("ranks");

const NONE: string[] = [];

export function PassportScreen({ view }: { view: PassportView }) {
  const params = useSearchParams();
  const tab = parseTab(params.get("tab"));
  const [page, setPage] = useState(() => parsePage(params.get("page"), buildPages(view.stamps).length));
  const [press, setPress] = useState<string[]>(NONE);
  const [celebrate, setCelebrate] = useState(false);
  const saving = useRef(0);

  // What is new since this device last looked. The first look only remembers.
  useLayoutEffect(() => {
    const { id } = view.person;
    const rank = view.progress.rank.level;
    const memory = readPassportMemory(id);
    const plan = planReveal(memory, view.stamps, rank);
    const waits = memory !== null && plan.press.length > 0;
    // New stamps count as seen once they were pressed in, the rank at once.
    writePassportMemory(id, { stamps: waits ? memory.stamps : view.stamps.map((s) => s.id), rank });
    if (waits) setPress(plan.press);
    if (plan.newRank && view.isOwn) setCelebrate(true);
  }, [view]);

  useEffect(() => () => window.clearTimeout(saving.current), []);


  return (
    <main className="mx-auto max-w-6xl pt-2 pb-2">
      <div className="mx-auto max-w-3xl px-4">
        {view.isOwn ? (
          <h1 className="sr-only">Your passport</h1>
        ) : (
          <div className="mb-1 flex items-center justify-between gap-3">
            <h1 className="line-clamp-2 min-w-0 font-hand text-2xl/6 font-bold wrap-anywhere">Passport of {view.person.name}</h1>
            <Link href="/passport" className="flex min-h-11 shrink-0 items-center text-sm font-bold underline underline-offset-4">
              <ChevronLeft className="size-4" aria-hidden />
              Back to yours
            </Link>
          </div>
        )}
      </div>
      {/* Stays in sight on the long tabs, below the app's own header. */}
      <div
        className={cn(
          "mx-auto max-w-3xl px-4",
          tab !== "passport" && "sticky top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-10 bg-background",
        )}
      >
        <RankBar progress={view.progress} celebrate={celebrate} onOpen={openRanks} />
      </div>
      <Tabs value={tab} onValueChange={(value) => openTab(String(value))} className="mt-2 gap-0">
        <div className="mx-auto w-full max-w-3xl px-4">
          <TabsList className="grid w-full grid-cols-3 border border-border p-0 group-data-horizontal/tabs:h-[2.875rem] pointer-coarse:group-data-horizontal/tabs:h-[2.875rem]">
            {TABS.map((t) => (
              <TabsTrigger key={t.key} value={t.key} className="h-full text-[15px] font-bold data-active:bg-card data-active:shadow-sm">
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="passport">
          <Book
            view={view}
            startPage={page}
            onPage={(next) => {
              setPage(next);
              // Once per stop, not once per page while leafing.
              window.clearTimeout(saving.current);
              saving.current = window.setTimeout(() => keepInAddress("page", next === 0 ? null : String(next)), 400);
            }}
            press={press}
            onPressed={() => {
              setPress(NONE);
              writePassportMemory(view.person.id, {
                stamps: view.stamps.map((s) => s.id),
                rank: view.progress.rank.level,
              });
            }}
            onRanks={openRanks}
            titled={!view.isOwn}
          />
        </TabsContent>
        <TabsContent value="ranks" className="px-4 pt-4 pb-4 text-base">
          <RanksTab view={view} />
        </TabsContent>
        <TabsContent value="family" className="px-4 pt-4 pb-4 text-base">
          <FamilyTab ranking={view.ranking} />
        </TabsContent>
      </Tabs>
    </main>
  );
}
