"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  startTransition,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import type { PassportView, Stamp } from "@/lib/passport/types";
import { cn } from "@/lib/utils";
import { BookEngine } from "./book-engine";
import { BookFace, type PageActions } from "./BookPages";
import {
  bookIndex,
  buildPages,
  buildSpreads,
  currentEntry,
  pageOfSpread,
  pageOfStamp,
  pageTitle,
  spreadOf,
  type BookPage,
  type Side,
} from "./pages";
import styles from "./passport.module.css";
import { StampCard } from "./StampCard";
import { leafWindow, restPose } from "./turn-math";

const WIDE = "(min-width: 900px)";
const subscribeWide = (onChange: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
};

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

export function Book({
  view,
  startPage,
  onPage,
  press,
  onPressed,
  onRanks,
  titled,
}: {
  view: PassportView;
  startPage: number;
  // The page that lies open, once it lies still.
  onPage: (page: number) => void;
  // New stamps to press in when the passport is opened.
  press: readonly string[];
  // Called when they are done, or skipped by a tap.
  onPressed: () => void;
  onRanks: () => void;
  // A title above takes some of the height.
  titled: boolean;
}) {
  const wide = useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
  const pages = useMemo(() => buildPages(view.stamps), [view.stamps]);
  const spreads = useMemo(() => buildSpreads(pages.length, wide), [pages.length, wide]);
  const index = useMemo(() => bookIndex(pages), [pages]);

  const [page, setPage] = useState(startPage);
  const open = Math.min(page, pages.length - 1);
  const spread = spreadOf(open, wide);
  // Leaves asked for by a jump, on top of the ones around the open page.
  const [extra, setExtra] = useState<number[]>([]);
  const [pressed, setPressed] = useState<readonly string[]>([]);
  const [heading, setHeading] = useState("");
  const [card, setCard] = useState<Stamp | null>(null);

  const unseen = useMemo(() => new Set(press.filter((id) => !pressed.includes(id))), [press, pressed]);
  const leaves = [...new Set([...leafWindow(spread, spreads.length), ...extra])]
    .filter((i) => i < spreads.length)
    .sort((a, b) => a - b);

  const desk = useRef<HTMLDivElement>(null);
  const engine = useRef<BookEngine | null>(null);
  const revealing = useRef(false);

  const rested = useEffectEvent((at: number) => {
    const next = pageOfSpread(at, wide);
    startTransition(() => {
      // The page stays the same when only the width changed.
      setPage((now) => (spreadOf(now, wide) === at ? now : next));
      setExtra([]);
    });
    if (spreadOf(open, wide) !== at) onPage(next);
    if (at > 0) void reveal();
  });
  const turning = useEffectEvent((to: number) => {
    setHeading(pageTitle(pages[pageOfSpread(to, wide)], pageOfSpread(to, wide)));
  });

  // Presses the new stamps in, one after the other. Any tap or key ends it.
  const reveal = async () => {
    const book = engine.current;
    if (!book || revealing.current || unseen.size === 0) return;
    revealing.current = true;
    const stop = new AbortController();
    const skip = () => stop.abort();
    window.addEventListener("pointerdown", skip, { signal: stop.signal, capture: true });
    window.addEventListener("keydown", skip, { signal: stop.signal, capture: true });
    await pause(450);
    for (const id of unseen) {
      if (stop.signal.aborted) break;
      if (!(await book.go(spreadOf(pageOfStamp(pages, id), wide)))) break;
      if (stop.signal.aborted) break;
      await pause(180);
      if (stop.signal.aborted) break;
      await book.press(id, () => setPressed((now) => [...now, id]));
      const stamp = view.stamps.find((s) => s.id === id);
      if (stamp) setHeading(`New stamp: ${stamp.countryName}`);
      await pause(350);
    }
    stop.abort();
    onPressed();
    revealing.current = false;
  };

  // New stamps can turn up while the booklet already lies open.
  const waiting = unseen.size > 0;
  const lateReveal = useEffectEvent(() => {
    if (spread > 0) void reveal();
  });
  useEffect(() => {
    if (waiting) lateReveal();
  }, [waiting]);

  useLayoutEffect(() => {
    const book = new BookEngine(desk.current!, styles, {
      onRest: (at) => rested(at),
      onTurn: (to) => turning(to),
      onNeed: (needed) => setExtra(needed),
    });
    engine.current = book;
    return () => {
      book.destroy();
      engine.current = null;
    };
  }, []);

  const [viewVersion, setViewVersion] = useState({ view, n: 0 });
  if (viewVersion.view !== view) setViewVersion({ view, n: viewVersion.n + 1 });
  useLayoutEffect(() => {
    engine.current?.sync({ count: spreads.length, wide, spread, content: `${viewVersion.n}|${[...unseen].join()}` });
  });

  const go = (to: number) => void engine.current?.go(to);
  const step = (by: 1 | -1) => {
    const book = engine.current;
    if (book && !book.busy) go(book.spread + by);
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || card) return;
    const target = e.target as HTMLElement;
    // Tabs, menus and fields use the arrows themselves.
    if (target.closest?.('[role="tablist"], [role="menu"], [role="dialog"], input, textarea, select')) return;
    // The page under the focus is about to go away.
    if (desk.current?.contains(target)) desk.current.focus({ preventScroll: true });
    step(e.key === "ArrowRight" ? 1 : -1);
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listen);
    return () => window.removeEventListener("keydown", listen);
  }, []);

  // Stays the same object: a page is drawn once and not again at every turn.
  const actions: PageActions = useMemo(
    () => ({
      onOpenBook: () => {
        desk.current?.focus({ preventScroll: true });
        void engine.current?.go(1);
      },
      onStamp: setCard,
      onRanks,
    }),
    [onRanks],
  );

  return (
    <section aria-label="Booklet">
      <div
        ref={desk}
        tabIndex={-1}
        className={cn(styles.desk, titled && styles.titled)}
        // The click after a swipe is not a click.
        onClickCapture={(e) => {
          if (engine.current?.wasDragged()) {
            e.preventDefault();
            e.stopPropagation();
          }
        }}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("button, a")) return;
          const box = e.currentTarget.getBoundingClientRect();
          step(e.clientX > box.left + box.width * (wide ? 0.5 : 0.35) ? 1 : -1);
        }}
        onDragStart={(e) => e.preventDefault()}
      >
        <div data-part="rig" className={styles.rig}>
          <div data-part="book" className={styles.book} style={{ transform: "translate3d(-173px, 0, 0)" }}>
            <div data-part="groundL" className={cn(styles.ground, styles.groundL)} style={{ opacity: 0 }} />
            <div className={cn(styles.ground, styles.groundR)} />
            <div data-part="castL" className={cn(styles.cast, styles.castL)} />
            <div data-part="castR" className={cn(styles.cast, styles.castR)} />
            {leaves.map((i) => (
              <Leaf
                key={i}
                leaf={i}
                spread={spread}
                right={spreads[i].right}
                left={spreads[i + 1]?.left ?? null}
                view={view}
                pages={pages}
                unseen={unseen}
                actions={actions}
              />
            ))}
            <div data-part="curls" className={styles.curls} aria-hidden inert />
          </div>
        </div>
      </div>

      <div className="mx-auto flex h-13 max-w-3xl items-center px-1.5">
        <StepButton label="Previous page" disabled={spread === 0} onClick={() => step(-1)}>
          <ChevronLeft className="size-5.5" />
        </StepButton>
        <Index
          entries={index}
          current={currentEntry(index, spread === 1 ? 1 : open)}
          onPick={(p) => go(spreadOf(p, wide))}
        />
        <StepButton label="Next page" disabled={spread === spreads.length - 1} onClick={() => step(1)}>
          <ChevronRight className="size-5.5" />
        </StepButton>
      </div>
      <p className="sr-only" aria-live="polite">
        {heading}
      </p>
      <StampCard stamp={card} view={view} onClose={() => setCard(null)} />
    </section>
  );
}

const HIDDEN = { visibility: "hidden" } as const;

// Lies where it belongs from the first paint; from then on the engine moves it.
function Leaf({
  leaf,
  spread,
  right,
  left,
  view,
  pages,
  unseen,
  actions,
}: {
  leaf: number;
  spread: number;
  // The right page of this spread, and the left page of the next one behind it.
  right: Side;
  left: Side | null;
  view: PassportView;
  pages: readonly BookPage[];
  unseen: ReadonlySet<string>;
  actions: PageActions;
}) {
  const [{ hidden, ...style }] = useState(() => {
    const pose = restPose(leaf, spread);
    return {
      transform: `translateZ(${pose.z}px) rotateY(${pose.angle}deg)`,
      visibility: pose.visible ? ("visible" as const) : ("hidden" as const),
      hidden: pose.angle === 0 ? "back" : "front",
    };
  });
  return (
    <div data-leaf={leaf} className={cn(styles.leaf, leaf > 0 && styles.paperLeaf)} style={style}>
      <div className={styles.face} style={hidden === "front" ? HIDDEN : undefined}>
        <BookFace side={right} at="recto" view={view} pages={pages} unseen={unseen} actions={actions} />
        <div className={styles.shade} />
      </div>
      <div className={cn(styles.face, styles.back)} style={hidden === "back" ? HIDDEN : undefined}>
        {left && <BookFace side={left} at="verso" view={view} pages={pages} unseen={unseen} actions={actions} />}
        <div className={styles.shade} />
      </div>
    </div>
  );
}

function StepButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      // Not `disabled`: the button must keep the focus on the last page.
      aria-disabled={disabled}
      onClick={onClick}
      className="grid size-11 shrink-0 place-items-center hover:text-primary aria-disabled:cursor-default aria-disabled:opacity-30 aria-disabled:hover:text-foreground"
    >
      {children}
    </button>
  );
}

function Index({
  entries,
  current,
  onPick,
}: {
  entries: { label: string; page: number }[];
  current: number;
  onPick: (page: number) => void;
}) {
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const row = list.current;
    const item = row?.children[current] as HTMLElement | undefined;
    if (!row || !item) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo({
      left: item.offsetLeft - row.offsetLeft - row.clientWidth / 2 + item.offsetWidth / 2,
      behavior: calm ? "auto" : "smooth",
    });
  }, [current]);
  return (
    <nav aria-label="Passport pages" className="min-w-0 flex-1">
      <ul
        ref={list}
        className="mx-auto flex w-fit max-w-full overflow-x-auto [mask-image:linear-gradient(90deg,transparent,#000_16px,#000_calc(100%-16px),transparent)] px-3 [scrollbar-width:none]"
      >
        {entries.map((entry, i) => (
          <li key={entry.page} className="shrink-0">
            <button
              type="button"
              aria-current={i === current ? "page" : undefined}
              onClick={() => onPick(entry.page)}
              className="relative h-11 min-w-13 px-2 text-sm font-bold text-muted-foreground tabular-nums after:absolute after:inset-x-2 after:bottom-1.5 after:h-0.5 after:scale-x-0 after:bg-primary after:transition-transform hover:text-primary aria-[current]:text-foreground aria-[current]:after:scale-x-100"
            >
              {entry.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
