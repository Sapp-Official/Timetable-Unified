"use client";

import { useEffect, useRef, useState } from "react";
import { wantsLess } from "@/lib/client/motion";
import { firstTime, isPlaying, ONCE } from "@/lib/client/simulation";
import type { Bee as Flying } from "./bee";
import { isBeeDay } from "./when";

/** Now and then, one of the dots in the honeycomb turns out to be a bee. Goes inside the ring's box. */
export const Bee = ({ date, hive }: { date: string; hive: boolean }) => {
  const spot = useRef<HTMLButtonElement>(null);
  const bee = useRef<Flying | null>(null);
  const [out, setOut] = useState(false);

  useEffect(() => {
    if (!hive || wantsLess() || !(isPlaying() || isBeeDay(date)) || !firstTime(ONCE.bee, date, false)) return;
    // Once they've had a moment to look at the honeycomb.
    const timer = setTimeout(() => {
      if (document.hidden || !firstTime(ONCE.bee, date)) return;
      setOut(true);
    }, 4200);
    return () => clearTimeout(timer);
  }, [hive, date]);

  useEffect(() => {
    if (!out) return;
    let gone = false;
    import("./bee").then(({ releaseBee }) => {
      const at = spot.current;
      const ring = at?.closest<HTMLElement>(".dial");
      if (gone || !at || !ring) return;
      bee.current = releaseBee(ring, at, () => { bee.current = null; if (!gone) setOut(false); });
    }).catch(() => setOut(false));
    return () => {
      gone = true;
      bee.current?.stop();
    };
  }, [out]);
  useEffect(() => { if (!hive) bee.current?.stop(); }, [hive]);

  if (!out) return null;
  // It isn't needed for anything, so it isn't something to tab to or read out.
  return <button ref={spot} type="button" tabIndex={-1} aria-hidden="true" className="bee" onPointerDown={(e) => { e.stopPropagation(); bee.current?.loop(); }} />;
};
