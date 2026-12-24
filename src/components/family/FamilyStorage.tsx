import type { StorageInfo, VacationCount } from "@/lib/family-storage";
import { formatBytes } from "@/lib/format-bytes";
import { bytesOf, usageOf, type UsageLevel } from "@/lib/usage-bar";
import { cn } from "@/lib/utils";

const FILL: Record<UsageLevel, string> = { ok: "bg-chart-4", near: "bg-chart-3", full: "bg-destructive" };

// How full one family's plan is: vacations on a plan that counts them, storage
// on the others, and no bar where there is no limit. Names no plan or price: it
// also shows in the iPhone app.
export function FamilyStorage({ info, counts }: { info: StorageInfo | undefined; counts?: VacationCount }) {
  if (counts) {
    return (
      <UsageBar
        name="Vacations used"
        text={`${counts.used} of ${counts.max} vacations`}
        used={counts.used}
        limit={counts.max}
        note={counts.photosPerVacation === null ? undefined : `Up to ${counts.photosPerVacation} photos in each.`}
        near="Almost all used. After that no more vacations can be added, and nothing is lost."
        full="All used. Nothing is lost, but no more vacations can be added."
      />
    );
  }
  if (!info) return null;
  if (info.limitBytes === null) {
    return <p className="text-sm tabular-nums">{formatBytes(info.usedBytes)} used, no limit</p>;
  }
  return (
    <UsageBar
      name="Storage used"
      text={bytesOf(info.usedBytes, info.limitBytes)}
      used={info.usedBytes}
      limit={info.limitBytes}
      near="Almost full. When it is full no more photos can be added, and nothing is lost."
      full="Storage is full. Nothing is lost, but no more photos can be added."
    />
  );
}

// The bar alone; the text beside it carries the numbers.
export function Bar({
  name,
  text,
  percent,
  level,
  any,
  className,
}: {
  name: string;
  // What a screen reader says.
  text: string;
  percent: number;
  level: UsageLevel;
  // A little use still shows.
  any: boolean;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={text}
      className={cn("h-2 overflow-hidden rounded-full bg-border", className)}
    >
      <div className={`h-full ${FILL[level]}`} style={{ width: `${percent}%`, minWidth: any ? 4 : 0 }} />
    </div>
  );
}

function UsageBar({
  name,
  text,
  used,
  limit,
  note,
  near,
  full,
}: {
  name: string;
  text: string;
  used: number;
  limit: number;
  note?: string;
  near: string;
  full: string;
}) {
  const { percent, label, level } = usageOf(used, limit);
  return (
    <div className="flex w-72 max-w-full flex-col gap-1.5">
      <p className="text-sm text-foreground tabular-nums">
        {text}, {label}
      </p>
      <Bar name={name} text={`${text}, ${label}`} percent={percent} level={level} any={used > 0} />
      {note && <p className="text-sm text-muted-foreground">{note}</p>}
      {level !== "ok" && (
        <p className={level === "full" ? "text-sm text-destructive" : "text-sm text-foreground"}>
          {level === "full" ? full : near}
        </p>
      )}
    </div>
  );
}
