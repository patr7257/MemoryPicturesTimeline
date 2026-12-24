// The building blocks of the admin overview.
import { WARN_FRACTION } from "@/lib/capacity";
import { cn } from "@/lib/utils";

const nf = new Intl.NumberFormat("en-GB");
export const n = (v: number) => nf.format(v);

export const th = "px-3 py-2 text-left text-xs font-medium text-muted-foreground";
export const thNum = "px-3 py-2 text-right text-xs font-medium text-muted-foreground";
export const td = "px-3 py-2 align-top";
export const tdNum = "px-3 py-2 align-top text-right tabular-nums";

export const percentText = (fraction: number) => (fraction > 0 && fraction < 0.01 ? "under 1%" : `${Math.floor(fraction * 100)}%`);

export function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div>
        <h2 id={id} className="text-xl font-bold">
          {title}
        </h2>
        {intro && <p className="max-w-3xl text-sm text-pretty text-muted-foreground">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

export function Panel({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 border border-border bg-card p-4 sm:p-5">
      {title && <h3 className="font-bold">{title}</h3>}
      {children}
    </div>
  );
}

// Equal cards in even rows, whatever the width.
export function Tiles({ children, className }: { children: React.ReactNode; className?: string }) {
  return <dl className={cn("grid auto-rows-fr grid-cols-1 gap-3 min-[26rem]:grid-cols-2 lg:grid-cols-4", className)}>{children}</dl>;
}

export function Tile({ label, value, note, children }: { label: string; value: string; note?: string; children?: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col border border-border bg-card p-4">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-2xl font-bold">{value}</dd>
      {note && <dd className="mt-1 text-sm text-pretty text-muted-foreground">{note}</dd>}
      {children && <dd className="mt-2 flex flex-1 flex-col gap-2">{children}</dd>}
    </div>
  );
}

// The text beside it carries the numbers; from 80% the bar turns red.
export function Meter({ fraction, label, className }: { fraction: number; label: string; className?: string }) {
  const percent = Math.min(100, Math.max(0, fraction * 100));
  const high = fraction >= WARN_FRACTION;
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-valuetext={`${percentText(fraction)} used`}
      className={cn("h-2 w-full", high ? "bg-destructive/15" : "bg-primary/15", className)}
    >
      <div className={cn("h-full", high ? "bg-destructive" : "bg-primary", percent > 0 && "min-w-0.5")} style={{ width: `${percent}%` }} />
    </div>
  );
}
