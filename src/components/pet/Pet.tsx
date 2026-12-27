"use client";

import { useEffect, useMemo, useRef } from "react";
import type { TodayView } from "@/lib/client/day";
import { wantsLess } from "@/lib/client/motion";
import { firstTime, ONCE } from "@/lib/client/simulation";
import { usePi } from "../moments/Pi";
import { cx } from "../ui/cx";
import { doingNow } from "./brain";
import type { Creature } from "./creature";
import type { PetKind } from "./draw";
import { askPet } from "./ears";
import "./pet.css";

/** The creature on the ring, for anyone who's turned it on in Settings. Goes inside the ring's box. */
export const Pet = ({ view, kind, name }: { view: TodayView; kind: PetKind; name: string }) => {
  const spot = useRef<HTMLButtonElement>(null);
  const creature = useRef<Creature | null>(null);
  const doing = useMemo(() => doingNow(view), [view]);
  const latest = useRef({ doing, kind });
  useEffect(() => { latest.current = { doing, kind }; });

  useEffect(() => {
    const at = spot.current;
    const ring = at?.closest<HTMLElement>(".dial");
    if (!at || !ring) return;
    let gone = false;
    import("./creature").then(({ createCreature }) => {
      if (gone) return;
      const { doing: now, kind: which } = latest.current;
      // It hatches the first time, and again if they pick another.
      const still = wantsLess();
      const hatch = now.id !== "asleep" && firstTime(ONCE.pet, which);
      creature.current = createCreature(ring, at, { doing: now, kind: which, hatch: hatch && !still, still });
    }).catch(() => {});
    return () => {
      gone = true;
      creature.current?.destroy();
      creature.current = null;
    };
  }, []);

  // What it's doing changes a handful of times a day, though the view is a new one every minute.
  const key = JSON.stringify(doing);
  useEffect(() => { creature.current?.update(latest.current.doing, kind); }, [key, kind]);
  const pi = usePi(view);
  useEffect(() => { if (pi) askPet("pi"); }, [pi]);

  return (
    <button
      ref={spot} type="button" className={cx("pet")} aria-label={`${name || "Your ring pet"}, ${doing.says}. Pat`}
      // A finger or a mouse is dealt with as it happens. This is for the keyboard, and for screen readers.
      onClick={(event) => { if (event.detail === 0) creature.current?.pat(); }}
      onContextMenu={(event) => event.preventDefault()}
    />
  );
};
