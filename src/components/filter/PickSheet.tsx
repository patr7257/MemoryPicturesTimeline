"use client";

// The one way to pick from a list on a phone: a button that says what is chosen
// and opens a sheet from the bottom (a dialog on wider screens). `multiple`
// ticks several and applies them together; otherwise a tap chooses and closes.
import { useState } from "react";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog } from "@/components/vacations/ResponsiveDialog";
import { matchesText } from "@/lib/trip-search";
import { toggleId } from "@/lib/vacations-view";
import { cn } from "@/lib/utils";

export type PickOption = { id: string; label: string; detail?: string };

const SEARCH_FROM = 10;

type Props = {
  label: string;
  title: string;
  Icon: LucideIcon;
  options: readonly PickOption[];
  value: readonly string[];
  onPick: (ids: string[]) => void;
  multiple?: boolean;
  max?: number;
  // Between the list and the button, for what goes with the ticked ids.
  extra?: (ids: readonly string[]) => React.ReactNode;
  className?: string;
};

export function PickSheet({ label, title, Icon, className, ...list }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn("h-11 w-full justify-start rounded-full bg-card px-4 text-sm", className)}
      >
        <Icon aria-hidden />
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        <ChevronDown aria-hidden className="text-muted-foreground" />
      </Button>
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={title}>
        {open && <PickList {...list} onClose={() => setOpen(false)} />}
      </ResponsiveDialog>
    </>
  );
}

function PickList({
  options,
  value,
  onPick,
  multiple = false,
  max = Infinity,
  extra,
  onClose,
}: Omit<Props, "label" | "title" | "Icon" | "className"> & { onClose: () => void }) {
  const [ids, setIds] = useState<string[]>([...value]);
  const [query, setQuery] = useState("");
  const shown = options.filter((o) => matchesText(`${o.label} ${o.detail ?? ""}`, query));

  function tap(id: string) {
    if (multiple) {
      if (ids.includes(id) || ids.length < max) setIds(toggleId(ids, id));
      return;
    }
    onPick([id]);
    onClose();
  }

  return (
    <div className="flex flex-col gap-3">
      {options.length >= SEARCH_FROM && (
        <div className="relative">
          <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search the list"
            autoComplete="off"
            enterKeyHint="search"
            className="h-11 pl-9 text-base"
          />
        </div>
      )}
      <ul className="-mx-2">
        {shown.map((o) => {
          const on = ids.includes(o.id);
          return (
            <li key={o.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => tap(o.id)}
                className={cn("flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-base", on && "bg-muted font-semibold")}
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{o.label}</span>
                  {o.detail && <span className="block text-sm font-normal text-muted-foreground">{o.detail}</span>}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center border",
                    multiple ? "rounded-md" : "rounded-full",
                    on ? "border-primary bg-primary text-primary-foreground" : "border-input",
                  )}
                >
                  {on && <Check className="size-4" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="text-center text-muted-foreground">Nothing matches.</p>}
      {multiple && (
        <div className="sticky bottom-0 flex flex-col gap-3 bg-popover pt-2">
          {extra?.(ids)}
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" className="h-11 text-sm" disabled={ids.length === 0} onClick={() => setIds([])}>
              Clear
            </Button>
            <Button
              type="button"
              className="h-11 text-sm"
              onClick={() => {
                onPick(ids);
                onClose();
              }}
            >
              Show
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
