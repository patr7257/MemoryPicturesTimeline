// Which control Tab moves to inside a full-screen view that keeps the keyboard
// to itself. `current` is -1 when none of the controls has focus.
export function nextStop(count: number, current: number, back: boolean): number {
  if (count === 0) return -1;
  if (current < 0) return back ? count - 1 : 0;
  return (current + (back ? -1 : 1) + count) % count;
}
