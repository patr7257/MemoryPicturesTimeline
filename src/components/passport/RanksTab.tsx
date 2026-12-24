import { Check } from "lucide-react";
import type { ReactNode } from "react";

import type { Challenge, PassportView, XpGroup, XpLine } from "@/lib/passport/types";
// Relative: vitest runs without the @/ alias.
import { cn } from "../../lib/utils";
import { formatXp } from "./race";
import { RankTimeline } from "./RankTimeline";

const GROUPS: { key: XpGroup; title: string }[] = [
  { key: "travel", title: "Travel" },
  { key: "memories", title: "Keeping memories" },
  { key: "activity", title: "Using the app" },
];

// Panels below each other, never beside each other: their lengths differ.
export function RanksTab({ view }: { view: PassportView }) {
  const { progress, ranks, xpLines, challenges, isOwn, person } = view;
  return (
    // Not a grid: the strip of ranks would widen it past a phone's screen.
    <div className="flex flex-col gap-4">
      <Panel title={`The ${ranks.length === 10 ? "ten" : ranks.length} ranks`}>
        <RankTimeline ranks={ranks} progress={progress} hereLabel={isOwn ? "You are here" : `${person.name.split(" ")[0]} is here`} />
      </Panel>

      {challenges && challenges.length > 0 && (
        <Panel title="This month">
          <ul className="mt-1">
            {challenges.map((c) => (
              <ChallengeRow key={c.key} challenge={c} />
            ))}
          </ul>
        </Panel>
      )}

      {xpLines && (
        <Panel title={isOwn ? "How you earn XP" : `How ${person.name} earns XP`}>
          {GROUPS.map((group) => {
            const lines = xpLines.filter((l) => l.group === group.key);
            if (lines.length === 0) return null;
            return (
              <section key={group.key} className="mt-4">
                <h3 className="flex justify-between gap-3 border-b-2 border-border pb-1.5 text-[15px] font-extrabold tabular-nums">
                  {group.title}
                  <span>{formatXp(lines.reduce((sum, l) => sum + l.xp, 0))} XP</span>
                </h3>
                <ul>
                  {lines.map((line) => (
                    <XpRow key={line.rule} line={line} />
                  ))}
                </ul>
              </section>
            );
          })}
        </Panel>
      )}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-border bg-card p-4">
      <h2 className="font-hand text-3xl/8 font-bold">{title}</h2>
      {children}
    </section>
  );
}

// What, how much of it and the XP: three columns from md up, the same in every group.
function XpRow({ line }: { line: XpLine }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 border-b border-border py-2 last:border-b-0 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_6rem] md:gap-x-6">
      <span className="text-[15px]/tight font-semibold">{line.label}</span>
      <span className="col-start-1 text-[13px]/tight text-muted-foreground md:col-start-2 md:text-sm/tight">{line.detail}</span>
      <span
        className={cn(
          "col-start-2 row-span-2 row-start-1 text-right text-[15px] tabular-nums md:col-start-3 md:row-span-1",
          line.xp > 0 ? "font-extrabold" : "text-muted-foreground",
        )}
      >
        {formatXp(line.xp)} XP
      </span>
    </li>
  );
}

function ChallengeRow({ challenge }: { challenge: Challenge }) {
  const { goal } = challenge;
  const done = Math.min(challenge.done, goal);
  const complete = done >= goal;
  return (
    <li className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 gap-y-2 py-2.5 md:grid-cols-[1.75rem_minmax(0,2fr)_minmax(0,3fr)_6rem] md:gap-x-6">
      <span
        className={cn(
          "grid size-7 place-items-center border-[1.5px]",
          complete ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50",
        )}
        aria-hidden
      >
        {complete && <Check className="size-5" />}
      </span>
      <span className="text-[15px]/tight font-semibold">
        {challenge.label}
        <span className="mt-0.5 block text-[13px]/tight font-normal text-muted-foreground tabular-nums">
          {complete ? "Done" : `${done} of ${goal}`}
        </span>
      </span>
      <span className="text-right text-sm font-extrabold text-primary tabular-nums md:col-start-4">+{challenge.xp} XP</span>
      <span className="col-span-3 h-1.5 bg-border md:col-span-1 md:col-start-3 md:row-start-1" aria-hidden>
        <span
          className="block h-full origin-left bg-primary"
          style={{ transform: `scaleX(${(done / Math.max(1, goal)).toFixed(3)})` }}
        />
      </span>
    </li>
  );
}
