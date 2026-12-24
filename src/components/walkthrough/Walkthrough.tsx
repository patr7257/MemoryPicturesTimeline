"use client";

// "How it works": seven steps through the app. HowItWorksButton opens it in a
// dialog, /welcome shows it as a page. Next, Back, the arrow keys and a swipe move.
import { useEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { MotionConfig, motion } from "motion/react";
import { Check, ChevronLeft } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";

// Relative: vitest runs without the @/ alias.
import { demoHref } from "../../lib/demo/ids";
import { reportXp } from "../../lib/passport/report";
import { cn } from "../../lib/utils";
import { SignUpButton, useInAppShell } from "../demo/AccountNeededSheet";
import { askSignupState } from "../demo/signup-state";
import { Stage } from "./pictures";
import { stepsFor } from "./steps";
import { keyMove, stepAfter, swipeMove, type Move } from "./walk";

// A phone held sideways: the picture goes beside the words.
const SIDEWAYS = {
  row: "[@media(min-width:560px)_and_(max-height:559px)]:flex-row [@media(min-width:560px)_and_(max-height:559px)]:items-center-safe",
  half: "[@media(min-width:560px)_and_(max-height:559px)]:min-h-0 [@media(min-width:560px)_and_(max-height:559px)]:min-w-0 [@media(min-width:560px)_and_(max-height:559px)]:flex-1",
};

const wide = "inline-flex h-14 min-w-0 flex-1 items-center justify-center px-4 text-lg font-bold transition-colors duration-100";
const filled = "bg-foreground text-background hover:bg-foreground/85";
// One of the two choices at a visitor's end: the same size, whatever it says.
const choice = "inline-flex h-14 flex-[1_1_9rem] items-center justify-center px-2 text-base font-bold whitespace-nowrap transition-colors duration-100";

type Ends = {
  // Skip, Close and Done.
  onClose: () => void;
  // A link was followed, so the walkthrough is over as well.
  onFollow: () => void;
  // Opens the login where the page has it as a dialog. Without it, Log in is a link.
  onLogin?: () => void;
};

export function Walkthrough({ member = false, page = false, className, ...ends }: Ends & { member?: boolean; page?: boolean; className?: string }) {
  const steps = useMemo(() => stepsFor(member), [member]);
  const [{ at, from }, setAt] = useState({ at: 0, from: 0 });
  const root = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const ahead = useRef<HTMLImageElement[]>([]);
  const count = steps.length;
  const step = steps[at];
  const last = at === count - 1;
  const Heading = page ? "h1" : "h2";

  const move = (to: Move) => setAt((now) => ({ at: stepAfter(now.at, to, count), from: now.at }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const to = e.defaultPrevented ? null : keyMove(e);
      if (to) setAt((now) => ({ at: stepAfter(now.at, to, count), from: now.at }));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [count]);

  // This step's photos load with its picture, the next one's while it is read.
  // Held here, so the browser keeps them until they show.
  useEffect(() => {
    ahead.current = (steps[at + 1]?.photos ?? []).map((src) => {
      const img = new Image();
      img.src = src;
      return img;
    });
  }, [steps, at]);

  // Asked on the first step, so the last one opens with the right button.
  useEffect(() => {
    if (!member) void askSignupState();
  }, [member]);

  // Next and Back are gone at the ends. If one of them had the focus, the
  // headline takes it, so the keyboard does not start over at the top.
  useEffect(() => {
    if (at !== from && !root.current?.contains(document.activeElement)) title.current?.focus({ preventScroll: true });
  }, [at, from]);

  function onTouchStart(e: TouchEvent) {
    // Two fingers are a pinch.
    touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }
  function onTouchEnd(e: TouchEvent) {
    const start = touch.current;
    touch.current = null;
    if (!start) return;
    const to = swipeMove(e.changedTouches[0].clientX - start.x, e.changedTouches[0].clientY - start.y);
    if (to) move(to);
  }

  return (
    <MotionConfig reducedMotion="user">
      <section
        ref={root}
        aria-label="How it works"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
        onTouchCancel={() => (touch.current = null)}
        className={cn(
          "flex touch-pan-y flex-col overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[max(1.25rem,env(safe-area-inset-bottom))] pl-[max(1.25rem,env(safe-area-inset-left))] text-base transition-colors duration-300 motion-reduce:transition-none",
          step.dark ? "bg-foreground text-background [--focus:white]" : "bg-background text-foreground [--focus:var(--foreground)]",
          className,
        )}
      >
        <div className="flex h-12 shrink-0 items-center justify-between">
          <span className="font-hand text-2xl leading-none whitespace-nowrap">Vacation Timeline</span>
          {/* The page's last step has its own ways out, a dialog always needs one. */}
          {!(last && page) && (
            <button
              type="button"
              onClick={ends.onClose}
              className={cn("-mr-3 inline-flex h-11 items-center px-3 font-semibold", step.dark ? "text-background/80 hover:text-background" : "text-muted-foreground hover:text-foreground")}
            >
              {last ? "Close" : "Skip"}
            </button>
          )}
        </div>

        <div className={cn("flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto pt-2", SIDEWAYS.row)}>
          <motion.div
            key={`picture-${at}`}
            // The words of the last step's picture are never squeezed, a drawing is.
            className={cn("relative flex-1", step.Picture ? "min-h-36 self-stretch" : "flex min-h-fit flex-col justify-center", step.Picture && SIDEWAYS.half)}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.25 }}
          >
            {step.Picture ? (
              <Stage>
                <step.Picture />
              </Stage>
            ) : (
              <Choice />
            )}
          </motion.div>
          <div aria-live="polite" className={cn("shrink-0", step.Picture && "min-h-42", SIDEWAYS.half)}>
            <motion.div key={at} initial={{ opacity: 0, x: at < from ? -24 : 24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
              <p className={cn("text-xs font-extrabold tracking-[0.14em] uppercase", step.dark ? "text-accent" : "text-primary")}>
                <span className="sr-only">{`Step ${at + 1} of ${count}. `}</span>
                {step.small}
              </p>
              <Heading ref={title} tabIndex={-1} style={{ outline: "none" }} className="mt-1.5 font-hand text-4xl leading-none font-bold text-balance">
                {step.title}
              </Heading>
              <p className={cn("mt-2.5 leading-snug text-pretty", step.dark ? "text-background/80" : "text-muted-foreground")}>{step.text}</p>
            </motion.div>
          </div>
        </div>

        <Progress at={at} count={count} dark={step.dark} onBack={last && !member ? () => move("back") : undefined} />

        <Actions first={at === 0} last={last} member={member} dark={step.dark} onMove={move} {...ends} />
      </section>
    </MotionConfig>
  );
}

// Without and with an account, side by side in words.
function Choice() {
  return (
    <ul className="flex list-none flex-col gap-3 p-0">
      {[
        ["Without an account", "Walk through the whole app with the Holm family. They are made up."],
        ["With an account", "Your own vacations, photos, map and passport, seen only by the people you choose."],
      ].map(([title, text], i) => (
        <motion.li
          key={title}
          className="flex items-start gap-3 bg-card p-4 shadow-[0_4px_18px_var(--paper-shadow)]"
          initial={{ opacity: 0, y: 20, rotate: 0 }}
          animate={{ opacity: 1, y: 0, rotate: i ? 0.6 : -0.6 }}
          transition={{ type: "spring", stiffness: 170, damping: 19, delay: 0.1 + i * 0.12 }}
        >
          <span aria-hidden className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-4" strokeWidth={3} />
          </span>
          <span>
            <span className="block leading-tight font-extrabold">{title}</span>
            <span className="mt-1 block text-sm leading-snug text-muted-foreground">{text}</span>
          </span>
        </motion.li>
      ))}
    </ul>
  );
}

// The row of dots. On a visitor's last step it holds Back as well, so that the
// two choices below stand alone.
export function Progress({ at, count, dark, onBack }: { at: number; count: number; dark: boolean; onBack?: () => void }) {
  return (
    <div className={cn("relative flex shrink-0 items-center justify-center py-4", onBack && "min-h-15")}>
      {onBack && (
        <button type="button" aria-label="Back" onClick={onBack} className="absolute top-1/2 left-0 -ml-2.5 grid size-11 -translate-y-1/2 place-items-center hover:bg-foreground/5">
          <ChevronLeft aria-hidden className="size-5" />
        </button>
      )}
      <div aria-hidden className="flex gap-2">
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className={cn("h-2 transition-all duration-300 motion-reduce:transition-none", i === at ? "w-6" : "w-2", i !== at ? "bg-current opacity-25" : dark ? "bg-accent" : "bg-primary")}
          />
        ))}
      </div>
    </div>
  );
}

const loginLink =
  "-mx-1 inline-flex min-h-11 items-center px-1 font-bold underline decoration-2 underline-offset-4 transition-colors duration-100 hover:bg-accent hover:text-accent-foreground hover:decoration-primary active:bg-primary active:text-primary-foreground";

// The bottom of a step: Back and Next, and at the end where to go from here.
export function Actions({
  first,
  last,
  member,
  dark,
  onMove,
  onClose,
  onFollow,
  onLogin,
}: Ends & { first: boolean; last: boolean; member: boolean; dark: boolean; onMove: (to: Move) => void }) {
  // The app's login is its own page; browsers get the dialog on the front page.
  const login = (useInAppShell() ? "/login" : "/?login=1") as Route;
  if (last && !member) {
    return (
      <div className={cn("flex shrink-0 flex-col gap-1.5", SIDEWAYS.row)}>
        {/* Two equal choices: side by side, or below each other where the words do not fit. */}
        <div className={cn("flex flex-wrap gap-2.5", SIDEWAYS.half)}>
          <Link href={demoHref("/timeline")} onClick={onFollow} className={cn(choice, filled)}>
            Demo tour
          </Link>
          {/* The click on the link inside bubbles up to here. */}
          <div className="flex flex-[1_1_9rem]" onClick={onFollow}>
            <SignUpButton className={cn(choice, "border-0 bg-primary text-primary-foreground hover:bg-primary/85")} />
          </div>
        </div>
        <p className="shrink-0 text-center">
          Already have an account?{" "}
          <span className="whitespace-nowrap">
            {onLogin ? (
              <button type="button" onClick={onLogin} className={loginLink}>
                Log in here
              </button>
            ) : (
              <Link href={login} onClick={onFollow} className={loginLink}>
                Log in here
              </Link>
            )}
            .
          </span>
        </p>
      </div>
    );
  }
  return (
    <div className="flex shrink-0 gap-2.5">
      {!first && (
        <button
          type="button"
          aria-label="Back"
          onClick={() => onMove("back")}
          className={cn("grid size-14 shrink-0 place-items-center border-2", dark ? "border-background/40 hover:bg-background/10" : "border-foreground/30 hover:bg-foreground/5")}
        >
          <ChevronLeft aria-hidden className="size-6" />
        </button>
      )}
      {last ? (
        <button
          type="button"
          onClick={() => {
            reportXp("how_it_works");
            onClose();
          }}
          className={cn(wide, filled)}
        >
          Done
        </button>
      ) : (
        <button type="button" onClick={() => onMove("next")} className={cn(wide, dark ? "bg-background text-foreground hover:bg-background/85" : filled)}>
          Next
        </button>
      )}
    </div>
  );
}
