import { formatBytes } from "@/lib/plans";

// Storage as text plus a thin bar. No limit (founder) shows the text only.
export function StorageBar({
  usedBytes,
  limitBytes,
  fraction,
  overLimit,
}: {
  usedBytes: number;
  limitBytes: number | null;
  fraction: number | null;
  overLimit: boolean;
}) {
  if (limitBytes === null || fraction === null) {
    return (
      <span className="tabular-nums">
        {formatBytes(usedBytes)} <span className="text-muted-foreground">no limit</span>
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <span className={overLimit ? "tabular-nums text-destructive" : "tabular-nums"}>
        {formatBytes(usedBytes)} of {formatBytes(limitBytes)}
      </span>
      <div className="h-1 w-40 bg-muted" role="presentation">
        <div
          className={overLimit ? "h-full bg-destructive" : "h-full bg-primary"}
          style={{ width: `${Math.min(100, Math.round(fraction * 100))}%` }}
        />
      </div>
    </div>
  );
}
