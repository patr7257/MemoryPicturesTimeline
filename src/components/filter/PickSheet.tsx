"use client";

// The app's one picklist: a button that says what is chosen and opens a sheet
// from the bottom on a phone (a dialog on wider screens). `multiple` ticks
// several and applies them together; otherwise a tap chooses and closes. It
// looks like a text field, so it lines up with the search beside it.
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
  Icon?: LucideIcon;
  options: readonly PickOption[];
  value: readonly string[];
  onPick: (ids: string[]) => void;
  multiple?: boolean;
  max?: number;
  // Between the list and the button, for what goes with the ticked ids.
  extra?: (ids: readonly string[]) => React.ReactNode;
  className?: string;
  // For a <label htmlFor>.
  id?: string;
  disabled?: boolean;
  // Names the field where no visible text does: read as "<name>: <label>".
  name?: string;
  describedBy?: string;
  // From how many options the list gets a search field.
  searchFrom?: number;
  // What a search leaves; by default the options whose text matches.
  search?: (query: string) => readonly PickOption[];
};

export function PickSheet({ label, title, Icon, className, id, disabled, name, describedBy, ...list }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        aria-haspopup="dialog"
        id={id}
        disabled={disabled}
        aria-label={name ? `${name}: ${label}` : undefined}
        aria-describedby={describedBy}
        onClick={() => setOpen(true)}
        className={cn(
          "h-11 w-full min-w-0 justify-start gap-2 border-input bg-card px-3 text-sm font-normal md:pointer-fine:h-8 md:pointer-fine:text-xs",
          className,
        )}
      >
        {Icon && <Icon aria-hidden />}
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
  searchFrom = SEARCH_FROM,
  search,
  onClose,
}: Omit<Props, "label" | "title" | "Icon" | "className" | "id" | "disabled" | "name" | "describedBy"> & {
  onClose: () => void;
}) {
  const [ids, setIds] = useState<string[]>([...value]);
  const [query, setQuery] = useState("");
  const shown = search ? search(query) : options.filter((o) => matchesText(`${o.label} ${o.detail ?? ""}`, query));
  const searchable = options.length >= searchFrom;

  function tap(id: string) {
    if (multiple) {
      if (ids.includes(id) || ids.length < max) setIds(toggleId(ids, id));
      return;
    }
    onPick([id]);
    onClose();
  }

  return (
    // A searchable sheet keeps its height while the list shrinks, so the search
    // field does not slide down behind the phone's keyboard.
    <div className={cn("flex flex-col gap-3", searchable && "max-md:min-h-[65dvh]")}>
      {searchable && (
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
                className={cn("flex min-h-12 w-full items-center gap-3 px-3 py-2 text-left text-base", on && "bg-muted font-semibold")}
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{o.label}</span>
                  {o.detail && <span className="block text-sm font-normal text-muted-foreground">{o.detail}</span>}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-6 shrink-0 place-items-center border",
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
