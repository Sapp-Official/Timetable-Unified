import type { TodayView } from "@/lib/client/day";

/** When the small surprises happen. Pure, so each one can be checked against a date. */

/** About one Hive in twelve, and the same one for everybody, so there's someone to tell. */
export const isBeeDay = (date: string) => {
  let n = 2166136261;
  for (const letter of `bee ${date}`) n = Math.imul(n ^ letter.charCodeAt(0), 16777619);
  return ((n ^ (n >>> 15)) >>> 0) % 12 === 0;
};

const PI_AT = 15 * 60 + 14 + 15 / 60;
/** 3:14:15 in the afternoon, for three seconds. */
export const isPiTime = (minutes: number) => minutes >= PI_AT && minutes < PI_AT + 3 / 60;
export const inMaths = (view: Pick<TodayView, "state" | "focus">) => view.state === "class" && /^math/i.test(view.focus.above);
