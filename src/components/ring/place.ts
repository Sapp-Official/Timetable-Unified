/** Where the ring is, for anything that lives on it. There's only ever one ring, so there's only one of these. */
export type RingPlace = {
  /** The middle of the ring's tube at an angle, in the ring's own box. `out` is in ring radiuses: 1.144 is its outside edge. */
  at: (degrees: number, out: number) => { x: number; y: number };
  /** The dot that says what time it is, in degrees, or null when there isn't one. */
  knob: () => number | null;
  /** Which arcs run straight on into the next. */
  joined: () => boolean[];
};

let current: RingPlace | null = null;
const turners = new Set<(by: 1 | -1) => void>();
export const setRingPlace = (place: RingPlace | null) => { current = place; };
export const ringPlace = () => current;
/** The whole ring is about to go round one place, for another day. */
export const ringTurns = (by: 1 | -1) => turners.forEach((tell) => tell(by));
export const watchTurns = (tell: (by: 1 | -1) => void) => {
  turners.add(tell);
  return () => void turners.delete(tell);
};
