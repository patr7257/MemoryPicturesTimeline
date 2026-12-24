import { Check } from "lucide-react";
import type { ReactNode } from "react";

import type { Challenge, PassportView, XpGroup, XpLine } from "@/lib/passport/types";
import { cn } from "@/lib/utils";
import { formatXp } from "./race";
import { RankEmblem } from "./RankEmblem";

const GROUPS: { key: XpGroup; title: string }[] = [
  { key: "travel", title: "Travel" },
  { key: "memories", title: "Keeping memories" },
  { key: "activity", title: "Using the app" },
];

export function RanksTab({ view }: { view: PassportView }) {
  const { progress, ranks, xpLines, challenges, isOwn, person } = view;
  const level = progress.rank.level;
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <Panel title={`The ${ranks.length === 10 ? "ten" : ranks.length} ranks`}>
        <ol reversed className="mt-2">
          {[...ranks].reverse().map((rank) => {
            const here = rank.level === level;
            const reached = rank.level <= level;
            return (
              <li
                key={rank.level}
                aria-current={here ? "step" : undefined}
                className={cn("-mx-2 flex items-center gap-3 px-2 py-1.5", here && "bg-accent/60")}
              >
                <RankEmblem level={rank.level} reached={reached} className="size-12" />
                <span className="min-w-0 flex-1">
                  <span className={cn("block font-hand text-2xl/6 font-bold", !reached && "text-muted-foreground")}>
                    {rank.name}
                  </span>
                  <span className={cn("block text-[13px]/tight tabular-nums", here ? "font-bold" : "text-muted-foreground")}>
                    {here
                      ? isOwn
                        ? "You are here"
                        : `${person.name} is here`
                      : rank.xpFrom === 0
                        ? "From the start"
                        : `From ${formatXp(rank.xpFrom)} XP`}
                  </span>
                </span>
                <span className="font-hand text-2xl font-bold text-muted-foreground" aria-hidden>
                  {rank.level}
                </span>
              </li>
            );
          })}
        </ol>
      </Panel>

      <div className="grid gap-4">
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

function XpRow({ line }: { line: XpLine }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b border-border py-2 last:border-b-0">
      <span className="min-w-0 text-[15px]/tight font-semibold">
        {line.label}
        <span className="mt-0.5 block text-[13px]/tight font-normal text-muted-foreground">{line.detail}</span>
      </span>
      <span
        className={cn(
          "shrink-0 text-[15px] tabular-nums",
          line.xp > 0 ? "font-extrabold" : "text-muted-foreground",
        )}
      >
        {formatXp(line.xp)}
      </span>
    </li>
  );
}

function ChallengeRow({ challenge }: { challenge: Challenge }) {
  const { goal } = challenge;
  const done = Math.min(challenge.done, goal);
  const complete = done >= goal;
  return (
    <li className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-x-3 gap-y-2 py-2.5">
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
      <span className="text-sm font-extrabold text-primary tabular-nums">+{challenge.xp} XP</span>
      <span className="col-span-3 h-1.5 bg-border" aria-hidden>
        <span
          className="block h-full origin-left bg-primary"
          style={{ transform: `scaleX(${(done / Math.max(1, goal)).toFixed(3)})` }}
        />
      </span>
    </li>
  );
}
