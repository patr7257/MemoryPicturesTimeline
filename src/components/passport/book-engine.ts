// Moves the booklet: turning, dragging and stamping, straight on the DOM so no
// frame waits for React. React renders the leaves (Book.tsx); this file only
// sets transforms, opacity, visibility and inert on them.
import {
  bendAngles,
  cameraX,
  clamp01,
  completesTurn,
  dragProgress,
  easeInOut,
  easeOut,
  planTurn,
  restPose,
  showsFront,
  stripFronts,
  STRIPS,
  turnLeaves,
  type Turn,
} from "./turn-math";

const LEAF_W = 346;
const PAGE_W = 342;
const STRIP_W = PAGE_W / STRIPS;
const TURN_MS = 620;
// iOS uses a swipe from here to go back.
const EDGE_PX = 24;

type Leaf = {
  el: HTMLElement;
  front: HTMLElement;
  back: HTMLElement;
  frontShade: HTMLElement;
  backShade: HTMLElement;
};

type Curl = {
  root: HTMLElement;
  strips: { el: HTMLElement; front: HTMLElement; back: HTMLElement; isFront: boolean | null }[];
};

type Running = { turn: Turn; finish: (completed: boolean) => void };

type Drag = {
  id: number;
  x: number;
  y: number;
  // Set once the finger moves sideways.
  turn: Turn | null;
  startX: number;
  p: number;
  lastX: number;
  lastT: number;
  speed: number;
};

export type EngineCallbacks = {
  // The booklet lies still, open at this spread.
  onRest: (spread: number) => void;
  // A turn towards this spread was decided.
  onTurn: (spread: number) => void;
  // These leaves are about to be needed.
  onNeed: (leaves: number[]) => void;
};

const make = (className: string) => {
  const el = document.createElement("div");
  el.className = className;
  return el;
};

// A copy of a page with only the stamps that touch the strip starting at `from`.
function copySlice(page: Element, from: number): HTMLElement {
  const copy = page.cloneNode(false) as HTMLElement;
  for (const child of page.children) {
    if (!child.querySelector("[data-stamp]")) {
      copy.append(child.cloneNode(true));
      continue;
    }
    const list = child.cloneNode(false) as HTMLElement;
    for (const item of child.children) {
      const stamp = item.querySelector<HTMLElement>("[data-stamp]");
      // A tilted stamp reaches a little further than half its size.
      const reach = Number(stamp?.dataset.size) * 0.62;
      const x = Number(stamp?.dataset.x);
      if (x + reach > from && x - reach < from + STRIP_W) list.append(item.cloneNode(true));
    }
    copy.append(list);
  }
  return copy;
}

export class BookEngine {
  spread = 0;
  private count = 1;
  private wide = false;
  private layout = "";
  private content = "";
  // The pages changed during a turn: their bending copies are out of date.
  private stale = false;
  private leaves = new Map<number, Leaf>();
  private curls = new Map<string, Curl>();
  private running: Running | null = null;
  private drag: Drag | null = null;
  private dragged = false;
  private builder = 0;
  private waiting: (() => void)[] = [];
  private request = 0;
  private gone = false;
  private abort = new AbortController();
  private parts: Record<"book" | "rig" | "curls" | "castL" | "castR" | "groundL", HTMLElement>;
  private reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Without depth (software rendering) a leaf cannot turn over.
  private flat = !window.matchMedia("(-webkit-transform-3d)").matches;
  busy = false;

  constructor(
    private desk: HTMLElement,
    private css: Record<string, string>,
    private callbacks: EngineCallbacks,
  ) {
    const part = (name: string) => desk.querySelector<HTMLElement>(`[data-part="${name}"]`)!;
    this.parts = {
      book: part("book"),
      rig: part("rig"),
      curls: part("curls"),
      castL: part("castL"),
      castR: part("castR"),
      groundL: part("groundL"),
    };
    const on = { signal: this.abort.signal };
    desk.addEventListener("pointerdown", this.pointerDown, on);
    desk.addEventListener("pointermove", this.pointerMove, on);
    desk.addEventListener("pointerup", this.pointerUp, on);
    desk.addEventListener("pointercancel", this.pointerUp, on);
  }

  destroy() {
    this.gone = true;
    this.running?.finish(false);
    this.abort.abort();
    window.clearTimeout(this.builder);
    this.clearCurls();
    this.waiting = [];
  }

  // Pages fade into each other instead of turning.
  private get fades() {
    return this.reduced.matches || this.flat;
  }

  // After every React commit: find the leaves that are there now. A new layout
  // is another set of spreads, new content is something else on the same pages.
  sync(options: { count: number; wide: boolean; spread: number; content: string }) {
    const layout = `${options.wide}|${options.count}`;
    const changed = layout !== this.layout;
    if (changed) {
      this.running?.finish(false);
      this.drag = null;
      this.clearCurls();
      this.layout = layout;
      this.count = options.count;
      this.wide = options.wide;
      this.spread = Math.min(options.spread, options.count - 1);
    }
    if (options.content !== this.content) {
      this.content = options.content;
      // A turn that is under way ends first.
      if (this.running || this.drag?.turn) this.stale = true;
      else this.clearCurls();
    }
    const found = new Map<number, Leaf>();
    const added: number[] = [];
    for (const el of this.parts.book.querySelectorAll<HTMLElement>("[data-leaf]")) {
      const i = Number(el.dataset.leaf);
      const known = this.leaves.get(i);
      if (known?.el === el) {
        found.set(i, known);
        continue;
      }
      const [front, back] = el.children as unknown as HTMLElement[];
      found.set(i, {
        el,
        front,
        back,
        frontShade: front.lastElementChild as HTMLElement,
        backShade: back.lastElementChild as HTMLElement,
      });
      added.push(i);
    }
    this.leaves = found;
    if (changed) this.rest();
    else if (!this.running && !this.drag?.turn) this.rest(false);
    else for (const i of added) this.hide(i);
    const waiting = this.waiting;
    this.waiting = [];
    for (const go of waiting) go();
  }

  // True when the last press on the desk was a swipe, so the click is not one.
  wasDragged() {
    return this.dragged;
  }

  // Resolves true once the booklet lies open at the spread.
  async go(to: number): Promise<boolean> {
    const target = Math.max(0, Math.min(this.count - 1, to));
    this.running?.finish(true);
    if (target === this.spread) return true;
    const request = ++this.request;
    const turn = planTurn(this.spread, target);
    this.callbacks.onTurn(target);
    if (!(await this.have(turnLeaves(turn, this.count), request))) return false;
    if (this.fades) return this.fade(target);
    return this.run(turn, 0, 1, TURN_MS, easeInOut);
  }

  // Presses the wooden stamp down on a stamp that is still hidden.
  async press(stampId: string, show: () => void): Promise<void> {
    const button = [...this.leaves.values()]
      .flatMap((l) => [...l.el.querySelectorAll<HTMLElement>("[data-stamp]")])
      .find((el) => el.dataset.stamp === stampId);
    const page = button?.closest<HTMLElement>("[data-page]");
    if (!button || !page || this.fades) return show();

    this.busy = true;
    const { css } = this;
    const x = Number(button.dataset.x);
    const y = Number(button.dataset.y);
    const size = Number(button.dataset.size);
    const tilt = Number(button.dataset.tilt);
    const tool = make(css.stamper);
    const shadow = make(css.stamperShadow);
    const wood = make(css.stamperWood);
    tool.append(shadow, wood);
    page.append(tool);
    const k = (size * 1.06) / 176;
    const at = (dy: number, scale: number) =>
      `translate(${x - 88}px, ${y - 88 + dy}px) rotate(${tilt}deg) scale(${k * scale})`;
    const far = "translate(46px, 70px) scale(1.15)";
    const near = "translate(4px, 6px) scale(1.04)";
    const fall = { duration: 460, easing: "cubic-bezier(.6,0,.9,.4)", fill: "forwards" as const };
    const rise = { duration: 440, easing: "cubic-bezier(.2,.7,.2,1)", fill: "forwards" as const };
    try {
      shadow.animate([{ transform: far, opacity: 0.35 }, { transform: near, opacity: 1 }], fall);
      await tool.animate(
        [
          { transform: at(-60, 1.5), opacity: 0 },
          { transform: at(-46, 1.42), opacity: 1, offset: 0.35 },
          { transform: at(0, 1), opacity: 1 },
        ],
        fall,
      ).finished;
      show();
      this.parts.rig.animate(
        [{ translate: "0 0" }, { translate: "0 3px" }, { translate: "0 -1px" }, { translate: "0 0" }],
        180,
      );
      await new Promise((done) => setTimeout(done, 150));
      shadow.animate([{ transform: near, opacity: 1 }, { transform: far, opacity: 0 }], rise);
      await tool.animate(
        [
          { transform: at(0, 1), opacity: 1 },
          { transform: at(-40, 1.35), opacity: 1, offset: 0.55 },
          { transform: at(-80, 1.5), opacity: 0 },
        ],
        rise,
      ).finished;
    } finally {
      tool.remove();
      this.busy = false;
    }
  }

  // ---- Still ----

  private rest(tell = true) {
    if (this.stale) this.clearCurls();
    const { spread, wide, parts } = this;
    const live = wide
      ? [this.leaves.get(spread - 1)?.back, this.leaves.get(spread)?.front]
      : [this.leaves.get(spread)?.front];
    for (const [i, leaf] of this.leaves) {
      const pose = restPose(i, spread);
      const shown = pose.visible && !(this.flat && pose.z !== 0);
      leaf.el.style.visibility = shown ? "visible" : "hidden";
      leaf.el.style.transform = `translateZ(${pose.z}px) rotateY(${pose.angle}deg)`;
      leaf.frontShade.style.opacity = leaf.backShade.style.opacity = "0";
      leaf.front.style.visibility = pose.angle === 0 ? "" : "hidden";
      leaf.back.style.visibility = pose.angle === 0 ? "hidden" : "";
      for (const face of [leaf.front, leaf.back]) face.inert = !live.includes(face);
    }
    for (const curl of this.curls.values()) curl.root.style.visibility = "hidden";
    parts.castL.style.opacity = parts.castR.style.opacity = "0";
    parts.groundL.style.opacity = spread > 0 ? "1" : "0";
    this.camera(cameraX(spread, wide, LEAF_W));
    if (tell) this.callbacks.onRest(spread);
    this.build();
  }

  private hide(i: number) {
    const leaf = this.leaves.get(i);
    if (!leaf) return;
    leaf.el.style.visibility = "hidden";
    leaf.front.inert = leaf.back.inert = true;
  }

  private camera(x: number) {
    this.parts.book.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  }

  private async have(needed: number[], request: number): Promise<boolean> {
    if (needed.some((i) => !this.leaves.has(i))) {
      this.callbacks.onNeed(needed);
      // Each commit wakes this up; a newer request takes over.
      while (needed.some((i) => !this.leaves.has(i))) {
        await new Promise<void>((done) => this.waiting.push(done));
        if (this.gone || request !== this.request) return false;
      }
    }
    return true;
  }

  private async fade(target: number): Promise<boolean> {
    const { rig } = this.parts;
    await rig.animate([{ opacity: 1 }, { opacity: 0 }], 90).finished;
    if (this.gone) return false;
    this.spread = target;
    this.rest();
    await rig.animate([{ opacity: 0 }, { opacity: 1 }], 140).finished;
    return true;
  }

  // ---- Bending paper ----

  private curlKey = (front: number, back: number) => `${front}-${back}`;

  private clearCurls() {
    for (const curl of this.curls.values()) curl.root.remove();
    this.curls.clear();
    this.stale = false;
  }

  // Adds one strip to a bending copy of a sheet. Each strip shows a slice of
  // the same two pages and hangs on the strip before it.
  private addStrip(front: number, back: number): void {
    const { css } = this;
    const a = this.leaves.get(front)?.front.querySelector("[data-page]");
    const b = this.leaves.get(back)?.back.querySelector("[data-page]");
    if (!a || !b) return;
    const key = this.curlKey(front, back);
    let curl = this.curls.get(key);
    if (!curl) {
      const root = make(css.curl);
      root.style.visibility = "hidden";
      this.parts.curls.append(root);
      curl = { root, strips: [] };
      this.curls.set(key, curl);
    }
    const k = curl.strips.length;
    const strip = make(css.strip);
    const slice = (page: Element, x: number, extra: string) => {
      const el = make(`${css.slice} ${extra}`);
      const copy = copySlice(page, -x);
      copy.style.left = `${x}px`;
      el.append(copy, make(css.shade));
      strip.append(el);
      return el;
    };
    const frontSlice = slice(a, -k * STRIP_W, "");
    const backSlice = slice(b, -(PAGE_W - (k + 1) * STRIP_W), css.sliceBack);
    (curl.strips[k - 1]?.el ?? curl.root).append(strip);
    curl.strips.push({ el: strip, front: frontSlice, back: backSlice, isFront: null });
  }

  // Makes the bending copies of the next and the previous sheets ready while the
  // booklet lies still, one strip at a time. Copying costs time, so it never
  // happens during a turn: who leafs faster than this gets a stiff page.
  private build(wait = 120) {
    window.clearTimeout(this.builder);
    if (this.gone || this.fades) return;
    this.builder = window.setTimeout(() => {
      if (this.running || this.drag?.turn) return;
      const { spread } = this;
      const wanted = [spread, spread - 1, spread + 1].filter(
        (i) => i > 0 && i < this.count - 1 && this.leaves.has(i),
      );
      const keep = wanted.map((i) => this.curlKey(i, i));
      for (const [key, curl] of this.curls) {
        if (keep.includes(key)) continue;
        curl.root.remove();
        this.curls.delete(key);
      }
      const next = wanted.find((i) => (this.curls.get(this.curlKey(i, i))?.strips.length ?? 0) < STRIPS);
      if (next === undefined) return;
      this.addStrip(next, next);
      this.build(16);
    }, wait);
  }

  private bendable(turn: Turn): Curl | null {
    if (!turn.bends) return null;
    const curl = this.curls.get(this.curlKey(turn.front, turn.back));
    return curl?.strips.length === STRIPS ? curl : null;
  }

  // ---- Turning ----

  // Puts everything in place for a turn and returns what draws it at t.
  private stage(turn: Turn): (t: number) => void {
    const { spread: from, parts, wide } = this;
    const shown = turnLeaves(turn, this.count);
    for (const [i, leaf] of this.leaves) {
      leaf.el.style.visibility = shown.includes(i) ? "visible" : "hidden";
    }
    const front = this.leaves.get(turn.front)!;
    const back = this.leaves.get(turn.back)!;
    const jump = front !== back;
    const curl = this.bendable(turn);
    for (const other of this.curls.values()) {
      other.root.style.visibility = other === curl ? "visible" : "hidden";
    }
    if (jump) back.front.style.visibility = front.back.style.visibility = "hidden";
    if (curl) front.el.style.visibility = back.el.style.visibility = "hidden";
    // What lies under the sheet on both sides.
    const under = this.leaves.get(turn.back + 1);
    if (under) under.el.style.transform = "translateZ(-0.5px) rotateY(0deg)";
    const below = this.leaves.get(turn.front - 1);
    if (below) below.el.style.transform = "translateZ(-0.5px) rotateY(-180deg)";

    const x0 = cameraX(from, wide, LEAF_W);
    const x1 = cameraX(turn.to, wide, LEAF_W);
    return (t) => {
      const p = turn.dir > 0 ? t : 1 - t;
      const lift = Math.sin(Math.PI * p);
      const z = 0.8 + lift * 6;
      const camera = x0 + (x1 - x0) * t;
      if (curl) {
        const { root, step } = bendAngles(p);
        curl.root.style.transform = `translateZ(${z.toFixed(2)}px)`;
        const fronts = stripFronts(p, STRIP_W, -camera);
        curl.strips.forEach((strip, k) => {
          const dark = Math.sin((-(root + step * k) * Math.PI) / 180);
          strip.el.style.transform = `rotateY(${(k ? step : root).toFixed(2)}deg)`;
          if (strip.isFront !== fronts[k]) {
            strip.isFront = fronts[k];
            strip.front.style.opacity = fronts[k] ? "1" : "0";
            strip.back.style.opacity = fronts[k] ? "0" : "1";
          }
          const shade = (fronts[k] ? strip.front : strip.back).lastElementChild as HTMLElement;
          shade.style.opacity = (dark * (fronts[k] ? 0.27 : 0.2)).toFixed(3);
        });
      } else {
        const angle = `rotateY(${(-180 * p).toFixed(2)}deg)`;
        front.el.style.transform = `translateZ(${z.toFixed(2)}px) ${angle}`;
        if (jump) back.el.style.transform = `translateZ(${(z + 0.4).toFixed(2)}px) ${angle}`;
        const isFront = showsFront(-180 * p, 0, z, -camera);
        front.front.style.visibility = isFront ? "" : "hidden";
        back.back.style.visibility = isFront ? "hidden" : "";
        front.frontShade.style.opacity = (lift * 0.4).toFixed(3);
        back.backShade.style.opacity = (lift * 0.24).toFixed(3);
      }
      if (turn.front === 0) parts.groundL.style.opacity = clamp01(p * 2 - 1).toFixed(3);
      parts.castR.style.opacity = clamp01(lift * (1.25 - p)).toFixed(3);
      parts.castL.style.opacity = turn.front === 0 ? "0" : clamp01(lift * (p + 0.25)).toFixed(3);
      if (x0 !== x1) this.camera(camera);
    };
  }

  private run(
    turn: Turn,
    t0: number,
    t1: 0 | 1,
    ms: number,
    ease: (t: number) => number,
    draw = this.stage(turn),
  ): Promise<boolean> {
    return new Promise((done) => {
      let frame = 0;
      let start = -1;
      const finish = (completed: boolean) => {
        if (this.running !== running) return;
        cancelAnimationFrame(frame);
        this.running = null;
        if (completed && t1 === 1) this.spread = turn.to;
        if (!this.gone) this.rest();
        done(completed && t1 === 1);
      };
      const running: Running = { turn, finish };
      const tick = (now: number) => {
        if (start < 0) start = now;
        const k = clamp01((now - start) / ms);
        draw(t0 + (t1 - t0) * ease(k));
        if (k < 1) frame = requestAnimationFrame(tick);
        else finish(true);
      };
      this.running = running;
      draw(t0);
      frame = requestAnimationFrame(tick);
    });
  }

  // ---- Finger and mouse ----

  private pointerDown = (e: PointerEvent) => {
    this.dragged = false;
    if (e.button !== 0 || !e.isPrimary || this.busy) return;
    if (e.pointerType === "touch" && e.clientX < EDGE_PX) return;
    this.drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      turn: null,
      startX: 0,
      p: 0,
      lastX: e.clientX,
      lastT: e.timeStamp,
      speed: 0,
    };
  };

  private draw: ((t: number) => void) | null = null;

  private pointerMove = (e: PointerEvent) => {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.turn) {
      const dx = e.clientX - drag.x;
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      this.dragged = true;
      this.running?.finish(true);
      const to = this.spread + (dx < 0 ? 1 : -1);
      if (to < 0 || to >= this.count) {
        this.drag = null;
        return;
      }
      const turn = planTurn(this.spread, to);
      if (turnLeaves(turn, this.count).some((i) => !this.leaves.has(i))) return;
      this.request++;
      drag.turn = turn;
      drag.startX = e.clientX;
      this.desk.setPointerCapture(e.pointerId);
      this.draw = this.fades ? null : this.stage(turn);
    }
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) {
      const now = (-drag.turn.dir * (e.clientX - drag.lastX)) / dt;
      drag.speed = drag.speed * 0.4 + now * 0.6;
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
    }
    const scale = this.parts.groundL.getBoundingClientRect().height / 548;
    const width = LEAF_W * scale * (this.wide ? 1.6 : 0.92);
    drag.p = dragProgress(e.clientX - drag.startX, drag.turn.dir, width);
    this.draw?.(drag.p);
  };

  private pointerUp = (e: PointerEvent) => {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.id) return;
    this.drag = null;
    if (!drag.turn) return;
    // A finger that stopped before letting go has no speed left.
    const speed = e.timeStamp - drag.lastT > 80 ? 0 : drag.speed;
    const over = e.type === "pointerup" && completesTurn(drag.p, speed);
    const { draw } = this;
    this.draw = null;
    if (!draw) {
      if (over) void this.go(drag.turn.to);
      return;
    }
    if (over) this.callbacks.onTurn(drag.turn.to);
    const left = over ? 1 - drag.p : drag.p;
    void this.run(drag.turn, drag.p, over ? 1 : 0, 160 + 340 * left, easeOut, draw);
  };
}
