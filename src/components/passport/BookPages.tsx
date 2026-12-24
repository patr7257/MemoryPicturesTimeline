import Link from "next/link";
import type { ReactNode } from "react";

import { formatTripDates } from "@/lib/dates";
import type { PassportView, Stamp } from "@/lib/passport/types";
import { cn } from "@/lib/utils";
import { CoverEmblem, PerforatedNumber, Portrait } from "./BookArt";
import { fitSize, machineLines, pageTitle, stampSlot, yearSpan, type BookPage, type Side } from "./pages";
import styles from "./passport.module.css";
import endpaper from "./print/endpaper.webp";
import leather from "./print/leather.webp";
import paper1 from "./print/paper-1.webp";
import paper2 from "./print/paper-2.webp";
import paper3 from "./print/paper-3.webp";
import paper4 from "./print/paper-4.webp";
import seal from "./print/seal.svg";
import { StampArt } from "./stamps/StampArt";

const PAPERS = [paper1, paper2, paper3, paper4];
const image = (src: { src: string }) => ({ backgroundImage: `url("${src.src}")` });
const HAND = "font-hand font-bold";

export type PageActions = {
  onOpenBook: () => void;
  onStamp: (stamp: Stamp) => void;
  onRanks: () => void;
};

export function dateLabel(stamp: Stamp): string {
  if (stamp.date.kind === "day") return formatTripDates(stamp.date.date, null);
  return stamp.date.kind === "year" ? String(stamp.date.year) : "no date";
}

function stampLabel(stamp: Stamp): string {
  const visit = stamp.visit > 1 ? `, visit number ${stamp.visit}` : "";
  return `${[stamp.countryName, stamp.place, dateLabel(stamp)].filter(Boolean).join(", ")}${visit}`;
}

// One side of a leaf: a page, or the plain printed paper on the back of one.
export function BookFace({
  side,
  at,
  view,
  pages,
  unseen,
  actions,
}: {
  side: Side;
  at: "recto" | "verso";
  view: PassportView;
  pages: readonly BookPage[];
  // New stamps still waiting for the stamper.
  unseen: ReadonlySet<string>;
  actions: PageActions;
}) {
  if (side === "inside") {
    return (
      <>
        <div className={cn(styles.leather, styles.inside)} style={image(leather)} />
        <div className={styles.insideCover}>
          <Paper at={at} background={endpaper} dark>
            <Greeting view={view} />
          </Paper>
        </div>
      </>
    );
  }
  if (side === "plain") return <Paper at={at} background={paper2} />;
  if (side === "end") return <Paper at={at} background={endpaper} dark />;

  const page = pages[side.page];
  const label = pageTitle(page, side.page);
  switch (page.kind) {
    case "cover":
      return <Cover name={view.person.name} onOpen={actions.onOpenBook} />;
    case "id":
      return (
        <Paper at={at} background={paper1} label={label}>
          <Identity view={view} onRanks={actions.onRanks} />
        </Paper>
      );
    case "empty":
      return (
        <Paper at={at} background={paper3} label={label}>
          <FirstPage view={view} />
          <Foot number={side.page} passportNo={view.person.passportNo} />
        </Paper>
      );
    case "sofar":
      return (
        <Paper at={at} background={endpaper} label={label} dark>
          <SoFar view={view} />
        </Paper>
      );
    case "stamps":
      return (
        <Paper at={at} background={PAPERS[side.page % 4]} label={label}>
          <div className={styles.head}>
            <h3>Visas</h3>
            <span>{yearSpan(page.stamps)}</span>
          </div>
          <ul aria-label={label}>
            {page.stamps.map((stamp, i) => {
              const slot = stampSlot(i, page.perPage, stamp.variant);
              const design = view.designs[stamp.countryKey];
              return (
                <li key={stamp.id}>
                  <button
                    type="button"
                    aria-label={stampLabel(stamp)}
                    className={cn(styles.stamp, unseen.has(stamp.id) && styles.unseen)}
                    data-stamp={stamp.id}
                    data-x={slot.x}
                    data-y={slot.y}
                    data-size={slot.size}
                    data-tilt={slot.tilt}
                    style={{
                      width: slot.size,
                      height: slot.size,
                      transform: `translate(${slot.x - slot.size / 2}px, ${slot.y - slot.size / 2}px) rotate(${slot.tilt}deg)`,
                    }}
                    onClick={() => actions.onStamp(stamp)}
                  >
                    {design && <StampArt stamp={stamp} design={design} size={slot.size} />}
                  </button>
                </li>
              );
            })}
          </ul>
          <Foot number={side.page} passportNo={view.person.passportNo} />
        </Paper>
      );
  }
}

function Paper({
  at,
  background,
  label,
  dark,
  children,
}: {
  at: "recto" | "verso";
  background: { src: string };
  label?: string;
  dark?: boolean;
  children?: ReactNode;
}) {
  return (
    <section
      data-page
      aria-label={label}
      className={cn(styles.page, styles[at], dark && "bg-[#efd3ae]")}
      style={image(background)}
    >
      {children}
    </section>
  );
}

function Foot({ number, passportNo }: { number: number; passportNo: string }) {
  return (
    <>
      <PerforatedNumber text={passportNo} />
      <span className={styles.number} aria-hidden>
        {number}
      </span>
    </>
  );
}

function Cover({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <>
      <div className={cn(styles.leather, styles.outside)} style={image(leather)} />
      <div className={styles.blind} />
      <button type="button" className={styles.cover} onClick={onOpen} aria-label={`Open the passport of ${name}`}>
        <span className={cn(styles.brand, styles.foil)}>VACATION TIMELINE</span>
        <CoverEmblem className={styles.emblem} inside="oklch(.36 .092 32)" />
        <span className={cn(styles.word, styles.foil)}>Passport</span>
        <span className={cn(styles.bearer, styles.foil)} style={{ fontSize: fitSize(name, 17, 12, 24) }}>
          <b>{name}</b>
        </span>
        <svg className={styles.chip} viewBox="0 0 38 27" aria-hidden>
          <rect x="1" y="1" width="36" height="25" rx="2" />
          <path d="M1 13.5h10M27 13.5h10" />
          <circle cx="19" cy="13.5" r="8" />
        </svg>
      </button>
    </>
  );
}

function Greeting({ view }: { view: PassportView }) {
  const { name, familyName } = view.person;
  return (
    <>
      <CoverEmblem className="absolute top-14 left-[121px] size-[100px] text-[#8a3f22]" inside="#efd3ae" weight={2} />
      <p className={cn(HAND, "absolute inset-x-9 top-44 text-center text-2xl/[1.22] text-pretty wrap-anywhere text-[#5b2d1a]")}>
        {familyName ? `${familyName} kindly asks` : "The family kindly asks"} all who read this to let {name} pass
        freely, to lend a hand with the suitcases, and to point the way to the best ice cream in town.
      </p>
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs/tight font-bold text-[#7a4c30]">{label}</dt>
      <dd className="text-base/tight font-extrabold wrap-anywhere">{children}</dd>
    </div>
  );
}

function Identity({ view, onRanks }: { view: PassportView; onRanks: () => void }) {
  const { person, progress, stats } = view;
  const lines = machineLines(person.name, person.passportNo, stats.countries);
  return (
    <>
      <div className="absolute inset-x-5 top-4 flex items-end justify-between">
        <h3 className={cn(HAND, "text-[38px]/[0.9] text-[#8a3320]")}>Passport</h3>
        <p className="text-right text-xs/snug font-bold">
          Passport no.
          <strong className="block text-[15px] font-black tracking-wide">{person.passportNo}</strong>
        </p>
      </div>
      <Portrait
        color={person.color}
        clipId="passport-bust"
        className="absolute top-[74px] left-5 h-[164px] w-[126px] shadow-[0_0_0_1px_#b88b60]"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={seal.src} alt="" className="absolute top-[186px] left-[102px] size-[84px] opacity-60 mix-blend-multiply" />
      <dl className="absolute top-[70px] right-4 left-[164px] grid gap-2.5">
        <Field label="Name">
          <span style={{ fontSize: fitSize(person.name, 18, 13, 26) }}>{person.name}</span>
        </Field>
        {person.familyName && (
          <Field label="Family">
            <span style={{ fontSize: fitSize(person.familyName, 16, 12.5, 28) }}>{person.familyName}</span>
          </Field>
        )}
      </dl>
      <dl className="absolute inset-x-5 top-[262px] grid grid-cols-2 gap-x-4 gap-y-3">
        <Field label="Travelling since">{person.travellingSince ?? "Not yet"}</Field>
        <Field label="Countries">{stats.countries}</Field>
        <div className="col-span-2">
          <dt className="text-xs/tight font-bold text-[#7a4c30]">Rank</dt>
          <dd className="-my-4">
            <button
              type="button"
              onClick={onRanks}
              className="min-h-[55px] min-w-[55px] text-left text-base/tight font-extrabold underline decoration-1 underline-offset-4"
            >
              {progress.rank.level}, {progress.rank.name}
            </button>
          </dd>
        </div>
      </dl>
      <div className="absolute inset-x-5 top-[358px] h-[66px] border-b border-[#a5794f]">
        <span
          className={cn(HAND, "absolute bottom-1 left-2 origin-bottom-left -rotate-3 leading-none whitespace-nowrap text-[#26335e]")}
          style={{ fontSize: fitSize(person.name, 42, 17, 13) }}
          aria-hidden
        >
          {person.name}
        </span>
      </div>
      <p className="absolute top-[428px] right-5 text-[11.5px] font-bold text-[#7a4c30]">Signature of bearer</p>
      <div className="absolute inset-x-0 bottom-0 h-[86px] border-t border-[#d9bf97] bg-[#fbf5e8] px-4 pt-3.5" aria-hidden>
        <svg viewBox="0 0 310 42" className="h-[42px] w-full fill-[#2d211a] font-mono text-xs font-semibold">
          <text y="14" textLength="310">{lines[0]}</text>
          <text y="36" textLength="310">{lines[1]}</text>
        </svg>
      </div>
    </>
  );
}

function FirstPage({ view }: { view: PassportView }) {
  const link =
    "flex min-h-[55px] items-center justify-center border-[1.5px] border-[#8f3423] px-4 text-base font-extrabold";
  return (
    <>
      <div className={styles.head}>
        <h3>Visas</h3>
        <span>Still empty</span>
      </div>
      <div className="absolute top-[74px] left-1/2 grid size-[150px] -translate-x-1/2 -rotate-6 place-items-center rounded-full border-2 border-dashed border-[#8d7864] px-6 text-center">
        <p className={cn(HAND, "text-[25px]/[1.05] text-[#6b5847]")}>Your first stamp goes here</p>
      </div>
      <p className="absolute inset-x-8 top-[250px] text-center text-pretty font-semibold">
        {view.isOwn
          ? "Every country you visit puts a stamp in this passport. Start with a vacation, or mark a country you have been to."
          : `Every country ${view.person.name} visits puts a stamp in this passport.`}
      </p>
      {view.isOwn && (
        <div className="absolute inset-x-8 top-[356px] grid gap-3">
          <Link href="/vacations?new=1" className={cn(link, "bg-[#8f3423] text-[#fbf0dc]")}>
            New vacation
          </Link>
          <Link href="/countries" className={cn(link, "bg-[#fbf5e8] text-[#6d2517]")}>
            Countries
          </Link>
        </div>
      )}
    </>
  );
}

function SoFar({ view }: { view: PassportView }) {
  const { stats } = view;
  const rows: [string | number, string][] = [
    [stats.countries, stats.countries === 1 ? "country" : "countries"],
    [stats.continents, stats.continents === 1 ? "continent" : "continents"],
    [stats.vacations, stats.vacations === 1 ? "vacation" : "vacations"],
    [`${stats.worldPercent}%`, "of the world"],
  ];
  return (
    <div className="absolute inset-x-[30px] inset-y-9 flex flex-col bg-[#f8e8cc] px-5 py-4 text-[#5b2d1a] shadow-[0_0_0_1px_#c08a5c,0_0_0_4px_#f8e8cc,0_0_0_5px_#c08a5c]">
      <h3 className={cn(HAND, "text-[34px]/none")}>So far</h3>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2.5 tabular-nums">
        {rows.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-[13.5px]/tight font-bold">{label}</dt>
            <dd className="text-[27px]/none font-black">{value}</dd>
          </div>
        ))}
      </dl>
      <ul className="mt-3.5 grid gap-1.5 border-t border-[#c08a5c] pt-3" aria-label="Countries per continent">
        {view.continents.filter((c) => c.total > 0).map((c) => (
          <li key={c.continent} className="text-[13px]/tight font-bold">
            <span className="flex justify-between gap-2 tabular-nums">
              {c.continent}
              <span>
                {c.visited} of {c.total}
              </span>
            </span>
            <span className="mt-1 block h-[5px] bg-[#e3c69d]">
              <span
                className="block h-full origin-left bg-[#8f3423]"
                style={{ transform: `scaleX(${(c.visited / Math.max(1, c.total)).toFixed(3)})` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className={cn(HAND, "mt-auto text-lg/none whitespace-nowrap")}>If found, take the scenic route home.</p>
    </div>
  );
}
