// The rules of the walkthrough: which way a key or a swipe goes, and how large
// it is. Pure, unit tested.

export type Move = "next" | "back";

/** The step after a move. It stops at both ends. */
export function stepAfter(at: number, move: Move, count: number): number {
  return Math.min(count - 1, Math.max(0, at + (move === "next" ? 1 : -1)));
}

export function keyMove(e: { key: string; ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }): Move | null {
  // Alt and left is the browser's own way back.
  if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return null;
  if (e.key === "ArrowRight") return "next";
  if (e.key === "ArrowLeft") return "back";
  return null;
}

const SWIPE_PX = 48;

/** A finger that moved dx, dy. A tap, a short drag and a scroll are no swipe. */
export function swipeMove(dx: number, dy: number): Move | null {
  if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return null;
  return dx < 0 ? "next" : "back";
}

// Where the iPhone app and a home screen install start when signed out. A
// sign-in that was asked for, or that failed, never waits behind the walkthrough.
export function appEntry({ login, failed }: { login: boolean; failed: boolean }) {
  if (failed) return "/login?error=link" as const;
  return login ? ("/login" as const) : ("/welcome" as const);
}

// The whole screen on a phone, a panel where there is room for one.
export const PANEL =
  "h-dvh w-full [@media(min-width:640px)_and_(min-height:560px)]:h-[min(44rem,calc(100dvh-4rem))] [@media(min-width:640px)_and_(min-height:560px)]:w-[27rem]";
