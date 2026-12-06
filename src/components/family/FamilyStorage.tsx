import type { StorageInfo } from "@/lib/family-storage";
import { formatBytes } from "@/lib/plans";

// One family's storage: the text carries the information, the bar is decoration.
export function FamilyStorage({ info }: { info: StorageInfo | undefined }) {
  if (!info) return null;
  const { usedBytes, limitBytes, fraction } = info;
  const full = limitBytes !== null && usedBytes >= limitBytes;
  if (limitBytes === null || fraction === null) {
    return (
      <p className="text-sm tabular-nums">
        {formatBytes(usedBytes)}, no limit
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <p className={full ? "text-sm tabular-nums text-destructive" : "text-sm tabular-nums"}>
        {formatBytes(usedBytes)} of {formatBytes(limitBytes)}
      </p>
      <div className="h-1 w-40 bg-muted" aria-hidden="true">
        <div
          className={full ? "h-full bg-destructive" : "h-full bg-primary"}
          style={{ width: `${Math.min(100, Math.round(fraction * 100))}%` }}
        />
      </div>
      {full && (
        <p className="text-xs text-muted-foreground">
          Storage is full. Nothing is lost, but new photos need a bigger plan.
        </p>
      )}
    </div>
  );
}
