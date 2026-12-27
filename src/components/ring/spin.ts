/**
 * Hold the logo and the ring winds back. Let go and it whips round, always a whole number of turns, so every arc comes home. The
 * logo and the ring both read their angle from here, from nothing but the time, so they always agree.
 */
const TURN = Math.PI * 2;
const WIND = 0.95;
const EASE = 3.4;

type Spin = { angle: number; speed: number; active: boolean };
const STILL: Spin = { angle: 0, speed: 0, active: false };

const watchers = new Set<(what: "hold" | "release") => void>();
let from = 0;
let heldAt: number | null = null;
/** Pulled by hand: how far, from 0 to 1. */
let pulled: number | null = null;
let freed: { at: number; start: number; end: number; length: number } | null = null;

const tell = (what: "hold" | "release") => watchers.forEach((watch) => watch(what));
const pull = (now: number, since: number) => 1 - Math.exp(-(now - since) / 900);

export const spinAt = (now = performance.now()): Spin => {
  if (pulled !== null) return { angle: from - WIND * pulled, speed: 0, active: true };
  if (heldAt !== null) return { angle: from - WIND * pull(now, heldAt), speed: 0, active: true };
  if (!freed) return STILL;
  const x = (now - freed.at) / freed.length;
  if (x >= 1) {
    freed = null;
    return STILL;
  }
  const distance = freed.end - freed.start;
  return {
    angle: freed.start + distance * (1 - (1 - x) ** EASE),
    speed: (distance * EASE * (1 - x) ** (EASE - 1)) / (freed.length / 1000),
    active: true,
  };
};

export const holdRing = () => {
  const { angle } = spinAt();
  from = angle - TURN * Math.round(angle / TURN);
  heldAt = performance.now();
  freed = null;
  tell("hold");
};

/** Winds it back by hand, for as far as someone's pulled the page down. */
export const pullRing = (by: number) => {
  if (pulled === null) {
    const { angle } = spinAt();
    from = angle - TURN * Math.round(angle / TURN);
    heldAt = freed = null;
  }
  pulled = by;
  tell("hold");
};
/** They didn't pull far enough, so it eases back to where it was. */
export const easeRing = () => {
  if (pulled === null) return;
  const { angle } = spinAt();
  pulled = null;
  freed = { at: performance.now(), start: angle, end: 0, length: 420 };
  tell("hold");
};

export const releaseRing = () => {
  const now = performance.now();
  if (heldAt === null && pulled === null) return;
  // Checking for something new is quick, so the ring doesn't go on about it.
  const power = pulled === null ? pull(now, heldAt!) : pulled * 0.5;
  const { angle } = spinAt(now);
  heldAt = pulled = null;
  freed = { at: now, start: angle, end: TURN * (1 + Math.round(power * 6)), length: 1300 + power * 2700 };
  tell("release");
};

export const watchSpin = (watch: (what: "hold" | "release") => void) => {
  watchers.add(watch);
  return () => void watchers.delete(watch);
};
