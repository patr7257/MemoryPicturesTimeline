"use client";

// The app's one picklist: a button that says what is chosen and opens the list.
// On a phone that is a sheet from the bottom. With a mouse on a wide screen a
// list of one choice is a small popup under the button, and a list of several
// is a dialog. `multiple` ticks several and applies them together; otherwise a
// tap chooses and closes. It looks like a text field, so it lines up with the
// search beside it.
import { useEffect, useRef, useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ResponsiveDialog, useMediaQuery } from "@/components/vacations/ResponsiveDialog";
import { moveInList, typeAhead } from "@/lib/pick-list";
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
  // The button is only the chevron: its words are for screen readers, and the
  // popup gets a width of its own. Otherwise it is exactly as wide as the button.
  iconOnly?: boolean;
  // Which edge of the button the popup lines up with.
  align?: "start" | "end";
  // From how many options the list gets a search field.
  searchFrom?: number;
  // What a search leaves; by default the options whose text matches.
  search?: (query: string) => readonly PickOption[];
};

export function PickSheet({ label, title, Icon, className, id, disabled, name, describedBy, iconOnly = false, align = "start", ...list }: Props) {
  const [open, setOpen] = useState(false);
  const mouse = useMediaQuery("(min-width: 768px) and (pointer: fine)");
  const popup = mouse && !list.multiple;
  const panel = useRef<HTMLDivElement>(null);
  const button = (
    <Button
      type="button"
      variant="outline"
      aria-haspopup="dialog"
      id={id}
      disabled={disabled}
      aria-label={name ? `${name}: ${label}` : undefined}
      aria-describedby={describedBy}
      onClick={popup ? undefined : () => setOpen(true)}
      className={cn(
        "h-11 w-full min-w-0 justify-start gap-2 border-input bg-card px-3 text-sm font-normal md:pointer-fine:h-8",
        iconOnly && "justify-center [&>span]:sr-only",
        className,
      )}
    >
      {Icon && <Icon aria-hidden />}
      <span className="min-w-0 flex-1 truncate text-left">{label}</span>
      <ChevronDown aria-hidden className="text-muted-foreground" />
    </Button>
  );
  const rows = open && <PickList {...list} compact={popup} onClose={() => setOpen(false)} />;

  if (popup) {
    return (
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger render={button} />
        <Popover.Portal>
          <Popover.Positioner
            side="bottom"
            align={align}
            sideOffset={4}
            // Under the button or above it, never beside it.
            collisionAvoidance={{ side: "flip", align: "shift", fallbackAxisSide: "none" }}
            className="z-50"
          >
            <Popover.Popup
              ref={panel}
              aria-label={title}
              data-inset-focus
              // The search field when there is one, else the chosen row.
              initialFocus={() =>
                panel.current?.querySelector<HTMLElement>("input") ??
                panel.current?.querySelector<HTMLElement>("[aria-pressed=true]") ??
                true
              }
              className={cn("flex max-h-[min(var(--available-height),24rem)] w-(--anchor-width) flex-col border border-input bg-popover text-popover-foreground shadow-md outline-none duration-150 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0 motion-reduce:animate-none", iconOnly && "min-w-56")}
            >
              {rows}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    );
  }
  return (
    <>
      {button}
      <ResponsiveDialog open={open} onOpenChange={setOpen} title={title}>
        {rows}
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
  compact,
  onClose,
}: Omit<Props, "label" | "title" | "Icon" | "className" | "id" | "disabled" | "name" | "describedBy" | "iconOnly" | "align"> & {
  // In the popup: smaller rows, and the list scrolls under the search field.
  compact: boolean;
  onClose: () => void;
}) {
  const [ids, setIds] = useState<string[]>([...value]);
  const [query, setQuery] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const matches = (o: PickOption) => matchesText(`${o.label} ${o.detail ?? ""}`, query);
  const shown = search ? search(query) : options.filter(matches);
  const searchable = options.length >= searchFrom;

  // A long list opens with the chosen row in view.
  useEffect(() => {
    if (compact) list.current?.querySelector("[aria-pressed=true]")?.scrollIntoView({ block: "nearest" });
  }, [compact]);

  function tap(id: string) {
    if (multiple) {
      if (ids.includes(id) || ids.length < max) setIds(toggleId(ids, id));
      return;
    }
    onPick([id]);
    onClose();
  }

  // Arrows, Home and End walk the rows. Typing on a row goes to the search
  // field, or in a short list to the next row with that letter.
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing) return;
    const rows = [...(list.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])];
    if (e.target === field.current) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        rows[0]?.focus();
      } else if (e.key === "Enter" && !multiple && query.trim()) {
        e.preventDefault();
        // Not a row that stays whatever is searched for.
        const first = shown.find(matches);
        if (first) tap(first.id);
      }
      return;
    }
    const at = rows.findIndex((row) => row === e.target);
    if (at < 0) return;
    if (e.key === "ArrowUp" && at === 0 && searchable) {
      e.preventDefault();
      field.current?.focus();
      return;
    }
    const to = moveInList(e.key, at, rows.length);
    if (to !== null) {
      e.preventDefault();
      rows[to].focus();
    } else if (e.key.length === 1 && e.key !== " ") {
      // The key press that follows lands in the field.
      if (searchable) field.current?.focus();
      else rows[typeAhead(e.key, at, shown.map((o) => o.label)) ?? at].focus();
    }
  }

  return (
    // A searchable sheet keeps its height while the list shrinks, so the search
    // field does not slide down behind the phone's keyboard.
    <div onKeyDown={onKeyDown} className={cn("flex min-h-0 flex-col", !compact && "gap-3", !compact && searchable && "max-md:min-h-[65dvh]")}>
      {searchable && (
        <div className={cn("relative shrink-0", compact && "border-b border-border p-1.5")}>
          <Search aria-hidden className={cn("pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground", compact && "left-4")} />
          <Input
            ref={field}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search the list"
            autoComplete="off"
            enterKeyHint="search"
            className={cn("h-11 pl-9 text-base", compact && "h-8 text-xs md:text-xs")}
          />
        </div>
      )}
      <ul ref={list} className={compact ? "min-h-0 overflow-y-auto overscroll-contain py-1" : "-mx-4 md:-mx-1"}>
        {shown.map((o) => {
          const on = ids.includes(o.id);
          return (
            <li key={o.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => tap(o.id)}
                className={cn(
                  "flex w-full items-center gap-3 text-left hover:bg-muted",
                  compact ? "min-h-8 px-3 py-1.5 text-sm" : "min-h-12 px-4 py-2 text-base",
                  on && "bg-muted font-semibold",
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block break-words">{o.label}</span>
                  {o.detail && <span className={cn("block font-normal text-muted-foreground", compact ? "text-xs" : "text-sm")}>{o.detail}</span>}
                </span>
                {/* A box to tick only where several can be ticked. */}
                {multiple ? (
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-6 shrink-0 place-items-center border",
                      on ? "border-primary bg-primary text-primary-foreground" : "border-input",
                    )}
                  >
                    {on && <Check className="size-4" />}
                  </span>
                ) : (
                  on && <Check aria-hidden className={cn("shrink-0 text-primary", compact ? "size-4" : "size-5")} />
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className={cn("text-center text-muted-foreground", compact && "p-3 text-sm")}>Nothing matches.</p>}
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
