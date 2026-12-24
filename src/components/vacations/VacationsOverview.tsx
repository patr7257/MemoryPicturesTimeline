"use client";

// The /vacations overview: summary strip, people filter, toolbar
// (search, year, sort, view) and the list as cards or a table. Search, year,
// sort and view live in the URL query string and are written with the History
// API, so typing never causes a server round trip and the back button steps
// through the changes. The people filter navigates instead: the
// server resolves it against what the viewer may see and hands down
// `resolved`.
import { useEffect, useMemo, useState, useTransition } from "react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, LayoutGroup, MotionConfig, motion } from "motion/react";
import { LayoutGrid, Plane, Plus, Rows3, Search, Upload, X } from "lucide-react";
import { toast } from "@/lib/toast";

import { deleteTrip } from "@/actions/trips";
import {
  SORT_KEYS,
  SORT_LABELS,
  applyViewState,
  availableYears,
  computeStats,
  formatYearSpan,
  hasActiveFilters,
  parseViewState,
  serializeViewState,
  wantsNewVacation,
  withoutNewParam,
  type SortKey,
  type ViewMode,
  type ViewState,
  type VacationListItem,
} from "@/lib/vacations-view";
import type { ResolvedFilter } from "@/lib/person-filter";
import type { PersonRef } from "@/lib/queries";
import { useDemo } from "@/components/demo/DemoProvider";
import { PeopleFilter } from "@/components/filter/PeopleFilter";
import { PickSheet } from "@/components/filter/PickSheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { PickerFamily } from "./PeoplePicker";
import { QuickEditVacation } from "./QuickEditVacation";
import { ResponsiveDialog } from "./ResponsiveDialog";
import { VacationForm } from "./VacationForm";
import { VacationCard, VacationRow } from "./VacationItems";

export function VacationsOverview({
  vacations,
  people,
  viewerPersonId,
  resolved,
  families,
  isSuperAdmin,
}: {
  vacations: VacationListItem[];
  people: PersonRef[];
  viewerPersonId: string | null;
  resolved: ResolvedFilter;
  // The active family, or none (FamilyScope.activeOnly).
  families: PickerFamily[];
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const demo = useDemo();
  const picked = resolved.selection.personIds;
  const state = useMemo(() => {
    const parsed = parseViewState(searchParams);
    // The people of the example have no uuids, so the parser drops them.
    return demo ? { ...parsed, person: picked } : parsed;
  }, [searchParams, demo, picked]);

  // The search box keeps its own text so typing is instant; the URL follows.
  const [qInput, setQInput] = useState(state.q);
  const [seenUrlQ, setSeenUrlQ] = useState(state.q);
  if (state.q !== seenUrlQ) {
    // The URL changed from outside (back button): adopt it.
    setSeenUrlQ(state.q);
    if (state.q !== qInput.trim()) setQInput(state.q);
  }

  const [creating, setCreating] = useState(false);
  // "?new=1" (the account menu's "New vacation") opens the dialog, also when
  // this page is already on screen. The param goes at once, so a reload or the
  // back button does not open it again.
  const wantsNew = wantsNewVacation(searchParams);
  const [seenNew, setSeenNew] = useState(false);
  if (wantsNew !== seenNew) {
    setSeenNew(wantsNew);
    if (wantsNew && !demo) setCreating(true);
  }
  useEffect(() => {
    if (!wantsNew) return;
    // Through the router: on a first load the History API is not yet Next's.
    const qs = withoutNewParam(searchParams.toString());
    router.replace((qs ? `${pathname}?${qs}` : pathname) as Route, { scroll: false });
  }, [wantsNew, searchParams, pathname, router]);
  const [editing, setEditing] = useState<VacationListItem | null>(null);
  const [deleting, setDeleting] = useState<VacationListItem | null>(null);
  const [deletePending, startDelete] = useTransition();

  function update(patch: Partial<ViewState>, mode: "push" | "replace" = "push") {
    const qs = serializeViewState({ ...state, ...patch });
    const url = qs ? `${pathname}?${qs}` : pathname;
    if (mode === "replace") window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  }

  const effective: ViewState = { ...state, q: qInput };
  const effectivePeople = resolved.effective;
  const shown = useMemo(
    () => applyViewState(vacations, effective, effectivePeople),
    [vacations, qInput, state, effectivePeople], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const stats = useMemo(() => computeStats(vacations), [vacations]);
  const years = useMemo(() => availableYears(vacations), [vacations]);
  // Only the people filter the server accepted counts; ids it dropped do not.
  const filtered =
    hasActiveFilters({ ...effective, person: [] }) || resolved.effective !== null;
  // The chips keep the page's own params when they toggle.
  const keep = Object.fromEntries(
    new URLSearchParams(serializeViewState({ ...effective, person: [] })),
  );

  function clearFilters() {
    setQInput("");
    // The people filter is resolved on the server, so this is a navigation.
    const qs = serializeViewState({ ...state, q: "", year: null, person: [] });
    router.push((qs ? `${pathname}?${qs}` : pathname) as Route);
  }

  function confirmDelete() {
    const target = deleting;
    if (!target) return;
    startDelete(async () => {
      try {
        await deleteTrip(target.id);
        toast.success(`Deleted "${target.title}"`);
        setDeleting(null);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not delete the vacation");
      }
    });
  }

  // The example mounts none of the forms below: its buttons ask for an account.
  const create = demo ? demo.ask : () => setCreating(true);
  const handlers = demo
    ? { onQuickEdit: demo.ask, onDelete: demo.ask }
    : { onQuickEdit: setEditing, onDelete: setDeleting };

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-6 sm:px-6 md:gap-5">
        <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
          <div>
            <h1 className="font-hand text-4xl leading-none sm:text-5xl">Vacations</h1>
            <p className="mt-1 hidden text-sm text-muted-foreground sm:block">
              Every vacation you can see, with the details to find and edit them.
            </p>
          </div>
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button onClick={create} className="h-11 px-2 md:h-8 md:px-2.5">
              <Plus />
              New vacation
            </Button>
            <Button
              variant="outline"
              {...(demo ? { onClick: demo.ask } : { nativeButton: false, render: <Link href="/upload" /> })}
              className="h-11 bg-card px-2 md:h-8 md:px-2.5"
            >
              <Upload />
              Upload images
            </Button>
          </div>
        </header>

        {vacations.length === 0 ? (
          <EmptyAll onCreate={create} />
        ) : (
          <>
            <dl className="grid grid-cols-[1fr_1fr_1.9fr_1fr] divide-x divide-border border border-border bg-card md:grid-cols-4 md:gap-3 md:divide-x-0 md:border-0 md:bg-transparent">
              <Stat label="Vacations" value={String(stats.count)} />
              <Stat label="Photos" value={stats.photos.toLocaleString("en-GB")} />
              <Stat label="Years" value={formatYearSpan(stats)} />
              <Stat label="Places" value={String(stats.places)} />
            </dl>

            {/* A column on a phone: search, people, then year and sort. From md
                up the people chips take their own line above the rest. */}
            <div role="search" className="flex flex-col gap-2 md:flex-row md:flex-wrap md:items-center">
              <div className="relative md:w-72">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  type="search"
                  value={qInput}
                  onChange={(e) => {
                    setQInput(e.target.value);
                    update({ q: e.target.value }, "replace");
                  }}
                  placeholder="Search title, place or notes"
                  aria-label="Search vacations"
                  className="h-11 bg-card pl-9 text-base md:h-8 md:text-xs"
                />
              </div>
              <div className="empty:hidden md:-order-1 md:w-full [&>nav]:max-w-none [&>nav]:px-0 [&>nav]:py-0">
                <PeopleFilter pathname="/vacations" resolved={resolved} keep={keep} />
              </div>
              <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
                <PickSheet
                  title="Year"
                  name="Filter by year"
                  label={state.year === null ? "All years" : String(state.year)}
                  options={[{ id: "", label: "All years" }, ...years.map((y) => ({ id: String(y), label: String(y) }))]}
                  value={[state.year === null ? "" : String(state.year)]}
                  onPick={([id]) => update({ year: id ? Number(id) : null })}
                  className="md:w-36"
                />
                <PickSheet
                  title="Sort by"
                  name="Sort"
                  label={SORT_LABELS[state.sort]}
                  options={SORT_KEYS.map((k) => ({ id: k, label: SORT_LABELS[k] }))}
                  value={[state.sort]}
                  onPick={([id]) => update({ sort: id as SortKey })}
                  className="md:w-36"
                />
              </div>
              <ViewSwitch value={state.view} onChange={(view) => update({ view })} />
            </div>

            {/* Seen only when something is filtered away; the totals are above. */}
            <p
              className={cn("flex min-h-6 flex-wrap items-center gap-x-3 text-sm text-muted-foreground", !filtered && "sr-only")}
              aria-live="polite"
            >
              <span>
                Showing {shown.length} of {vacations.length}
              </span>
              {filtered && (
                <Button variant="link" size="sm" onClick={clearFilters} className="h-auto px-0 text-sm">
                  <X />
                  Clear filters
                </Button>
              )}
            </p>

            {shown.length === 0 ? (
              <NoMatches onClear={clearFilters} />
            ) : (
              <LayoutGroup>
                {/* Cards: always on phones, and everywhere when chosen. */}
                <ul
                  className={cn(
                    "grid grid-cols-1 gap-4 min-[600px]:grid-cols-2 lg:grid-cols-3",
                    state.view === "table" && "lg:hidden",
                  )}
                >
                  <AnimatePresence>
                    {shown.map((trip, i) => (
                      <VacationCard key={trip.id} trip={trip} index={i} {...handlers} />
                    ))}
                  </AnimatePresence>
                </ul>

                {/* Table: lg and up, the default there. Below that its actions do not fit. */}
                {state.view === "table" && (
                  <div className="hidden overflow-x-auto border border-border bg-card shadow-[0_2px_10px_var(--paper-shadow)] lg:block">
                    <table className="w-full border-collapse text-left">
                      <caption className="sr-only">Vacations</caption>
                      <thead>
                        <tr className="border-b border-border bg-muted/60 text-xs text-muted-foreground">
                          <th scope="col" className="px-3 py-2 font-medium">
                            <span className="sr-only">Cover</span>
                          </th>
                          <th scope="col" className="px-3 py-2 font-medium">Vacation</th>
                          <th scope="col" className="px-3 py-2 font-medium">Dates</th>
                          <th scope="col" className="px-3 py-2 font-medium">Length</th>
                          <th scope="col" className="px-3 py-2 font-medium">Place</th>
                          <th scope="col" className="px-3 py-2 font-medium">People</th>
                          <th scope="col" className="px-3 py-2 font-medium">Photos</th>
                          <th scope="col" className="px-3 py-2 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((trip) => (
                          <VacationRow key={trip.id} trip={trip} {...handlers} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </LayoutGroup>
            )}
          </>
        )}
      </div>

      <ResponsiveDialog
        open={creating}
        onOpenChange={setCreating}
        title="New vacation"
        description="Tag who was there. They will be able to see it."
      >
        {creating && !demo && (
          <VacationForm
            people={people}
            viewerPersonId={viewerPersonId}
            families={families}
            isSuperAdmin={isSuperAdmin}
            onCreated={(id) => router.push(`/trips/${id}`)}
            onCancel={() => setCreating(false)}
          />
        )}
      </ResponsiveDialog>

      {!demo && (
        <QuickEditVacation trip={editing} people={people} families={families} onClose={() => setEditing(null)} />
      )}

      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !deletePending) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this vacation?</AlertDialogTitle>
            <AlertDialogDescription>
              &quot;{deleting?.title}&quot; and its {deleting?.photoCount ?? 0} photo
              {deleting?.photoCount === 1 ? "" : "s"} will be removed for everyone. This cannot be
              undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePending} className="h-11 md:h-8">
              Keep it
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePending}
              onClick={confirmDelete}
              className="h-11 md:h-8"
            >
              {deletePending ? "Deleting..." : "Delete vacation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </MotionConfig>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="min-w-0 px-1 py-2 text-center md:border md:border-border md:bg-card md:px-3 md:py-2.5 md:text-left md:shadow-[0_1px_6px_var(--paper-shadow)]"
    >
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-hand text-2xl leading-tight whitespace-nowrap md:text-3xl">{value}</dd>
    </motion.div>
  );
}

// Table or cards. Hidden on phones: they always get cards.
function ViewSwitch({ value, onChange }: { value: ViewMode; onChange: (v: ViewMode) => void }) {
  const item = (mode: ViewMode, label: string, icon: React.ReactNode) => (
    <Button
      type="button"
      variant={value === mode ? "default" : "outline"}
      size="sm"
      aria-pressed={value === mode}
      onClick={() => onChange(mode)}
      className="h-8"
    >
      {icon}
      {label}
    </Button>
  );
  return (
    <div role="group" aria-label="View" className="hidden gap-1 lg:ml-auto lg:flex">
      {item("table", "Table", <Rows3 />)}
      {item("cards", "Cards", <LayoutGrid />)}
    </div>
  );
}

function EmptyAll({ onCreate }: { onCreate: () => void }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center py-16 text-center">
      <Plane className="size-10 text-muted-foreground" aria-hidden />
      <p className="font-hand mt-4 text-3xl">No vacations yet.</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Vacations show up here when you create one, or when someone tags you in theirs.
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Button size="lg" onClick={onCreate} className="h-11 md:h-9">
          <Plus />
          New vacation
        </Button>
        <Button
          size="lg"
          variant="outline"
          nativeButton={false}
          render={<Link href="/upload" />}
          className="h-11 md:h-9"
        >
          Upload images
        </Button>
      </div>
    </section>
  );
}

function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center py-14 text-center">
      <Search className="size-9 text-muted-foreground" aria-hidden />
      <p className="font-hand mt-4 text-3xl">No vacations match these filters.</p>
      <p className="mt-2 text-sm text-muted-foreground">Try a different search, or start over.</p>
      <Button variant="outline" onClick={onClear} className="mt-5 h-11 md:h-8">
        Clear filters
      </Button>
    </section>
  );
}
