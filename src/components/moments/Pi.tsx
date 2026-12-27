"use client";

import { useNow } from "@/lib/client/clock";
import type { TodayView } from "@/lib/client/day";
import { wantsLess } from "@/lib/client/motion";
import { inMaths, isPiTime } from "./when";

/** In Maths, at 3:14 and fifteen seconds, the countdown is pi. Three seconds later it's a countdown again. */
export const usePi = (view: TodayView) => useNow((t) => isPiTime(t.minutes)) && inMaths(view) && !wantsLess();

export const Pi = () => (
  <span aria-hidden className="pi">
    {[..."3.14159"].map((letter, i) => <span key={i} style={{ animationDelay: `${i * 70}ms` }}>{letter}</span>)}
  </span>
);
