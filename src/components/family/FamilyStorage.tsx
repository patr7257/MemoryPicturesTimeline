import { formatBytes } from "@/lib/plans";

export type StorageInfo = {
  usedBytes: number;
  limitBytes: number | null;
  fraction: number | null;
  overLimit: boolean;
};

// One family's storage: the text carries the information, the bar is decoration.
export function FamilyStorage({ info }: { info: StorageInfo | undefined }) {
  if (!info) return null;
  const { usedBytes, limitBytes, fraction, overLimit } = info;
  if (limitBytes === null || fraction === null) {
    return (
      <p className="text-sm tabular-nums">
        {formatBytes(usedBytes)}, no limit
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <p className={overLimit ? "text-sm tabular-nums text-destructive" : "text-sm tabular-nums"}>
        {formatBytes(usedBytes)} of {formatBytes(limitBytes)}
      </p>
      <div className="h-1 w-40 bg-muted" aria-hidden="true">
        <div
          className={overLimit ? "h-full bg-destructive" : "h-full bg-primary"}
          style={{ width: `${Math.min(100, Math.round(fraction * 100))}%` }}
        />
      </div>
      {usedBytes >= limitBytes && (
        <p className="text-xs text-muted-foreground">
          Storage is full. Nothing is lost, but new photos need a bigger plan.
        </p>
      )}
    </div>
  );
}
