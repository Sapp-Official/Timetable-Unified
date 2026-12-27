"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { readClock, subscribeClock, useMinute } from "@/lib/client/clock";
import type { RingState } from "@/lib/client/day";
import { wantsLess } from "@/lib/client/motion";
import { firstTime, ONCE } from "@/lib/client/simulation";
import { angleToTime, dayRange, fiveArcs, isFestive, lookAt, lookOf, timeToAngle } from "./day-arcs";
import type { Arrival, RingEngine } from "./engine";
import { ringTurns, setRingPlace } from "./place";
import { letGo, scrubTo, scrubbedTo, subscribeScrub, useScrub } from "./scrub";
import { StillRing } from "./StillRing";
import "./ring.css";

type Props = {
  ring: RingState;
  /** The day it can be dragged through, when that isn't the day it's showing (over a weekend, say). */
  through?: { blocks: Extract<RingState, { kind: "day" }>["blocks"]; known: boolean };
  /** Today's date, for the season. */
  date: string;
  /** Off in Settings: the still ring, and nothing is loaded. */
  still?: boolean;
  /** Says a time out loud: "10:24 am, Mathematics, room 204". */
  describe: (minutes: number | null) => string;
  /** The day it's showing, and whether someone went to it. Going to a day turns the ring round to it. */
  showing?: string;
  chosen?: boolean;
  /** The first day back. It's built an arc at a time, once. */
  firstDay?: boolean;
  /** It's started being built. */
  onBuilding?: () => void;
  /** Someone has worked out that it can be dragged. */
  onDragged?: () => void;
  /** Anything that moves about on top of it. */
  over?: ReactNode;
  children: ReactNode;
};

/** The grains wind in the first time each day, and on the first day back they build it. After that they're simply there. */
const arrivalFor = (date: string, firstDay: boolean, remember: boolean): Arrival => {
  const today = firstTime(ONCE.gathered, date, remember);
  return firstDay && firstTime(ONCE.built, date, remember) ? "build" : today ? "gather" : "there";
};
const buzz = () => { if ("vibrate" in navigator) navigator.vibrate(6); };

/** The day as a ring, with whatever you put in it in the middle. Drag it to move through the day. */
export const DayRing = ({ ring, through, date, still = false, showing, chosen = false, firstDay = false, onBuilding, describe, onDragged, over, children }: Props) => {
  const field = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLSpanElement>(null);
  const slider = useRef<HTMLDivElement>(null);
  const engine = useRef<RingEngine | null>(null);
  const drag = useRef<{ angle: number; last: number } | null>(null);
  const [gaveUp, setGaveUp] = useState(false);

  const day = ring.kind === "day" ? ring : through;
  const arcs = useMemo(() => (day ? fiveArcs(day.blocks, day.known) : null), [day]);
  const live = ring.kind === "day" && ring.live;
  const minute = useMinute();
  const scrubMinute = useScrub((m) => (m === null ? null : Math.floor(m)));
  const range = arcs && dayRange(arcs);

  // What the engine and the knob read every frame. Set after each render, so neither of them causes one.
  const latest = useRef({ ring, day, arcs, live, date, firstDay, onBuilding });
  useEffect(() => { latest.current = { ring, day, arcs, live, date, firstDay, onBuilding }; });

  /** Where a point on the ring is, in the ring's own box: from the live one, or from the still one's plain circle. */
  const pointAt = useCallback((degrees: number, out = 1) => {
    const made = engine.current?.pointAt(degrees, out);
    if (made) return made;
    const size = root.current?.offsetWidth ?? 0;
    const angle = (degrees * Math.PI) / 180;
    const reach = (size / 2 / 1.144) * out;
    return { x: size / 2 + Math.sin(angle) * reach, y: size / 2 - Math.cos(angle) * reach };
  }, []);
  useEffect(() => {
    setRingPlace({
      at: pointAt,
      knob: () => {
        const { arcs: a, live: on } = latest.current;
        const to = scrubbedTo();
        return a && (on || to !== null) ? timeToAngle(a, to ?? readClock().minutes) : null;
      },
      joined: () => latest.current.arcs?.map((arc) => Boolean(arc.joined)) ?? [],
    });
    return () => setRingPlace(null);
  }, [pointAt]);

  const placeKnob = useCallback(() => {
    const { arcs: a, live: on } = latest.current;
    const el = knob.current;
    const box = root.current;
    if (!a || !el || !box) return;
    const minutes = scrubbedTo() ?? (on ? readClock().minutes : a[0].start);
    const at = pointAt(timeToAngle(a, minutes));
    el.style.translate = `${at.x.toFixed(2)}px ${at.y.toFixed(2)}px`;
  }, [pointAt]);

  useEffect(() => {
    const host = field.current;
    if (!host || still || gaveUp || wantsLess()) return;
    let gone = false;
    let giveBack = () => {};
    const { date: on, firstDay: back } = latest.current;
    // If it's about to arrive, there shouldn't be one there already. The words don't wait for it either way.
    if (arrivalFor(on, back, false) !== "there") host.dataset.arriving = "";
    const show = () => { delete host.dataset.arriving; };
    const overdue = setTimeout(show, 2500);
    let built: ReturnType<typeof setTimeout> | undefined;
    // On its own, after the page. If it never arrives the still ring has already said everything.
    import("./engine").then(({ borrowRing, returnRing }) => {
      if (gone) return;
      const made = borrowRing();
      if (!made) return show();
      giveBack = returnRing;
      engine.current = made;
      const arrival = arrivalFor(on, back, true);
      made.attach(host, {
        look: () => {
          const now = latest.current;
          const to = scrubbedTo();
          return to !== null && now.day && now.arcs ? lookAt(now.day.blocks, now.arcs, now.day.known, to, now.ring.kind === "day" && now.ring.lastDay) : lookOf(now.ring, readClock().minutes);
        },
        festive: () => isFestive(latest.current.date),
        onFrame: placeKnob,
        onReady: placeKnob,
        onGiveUp: () => setGaveUp(true),
      }, arrival);
      show();
      if (arrival === "build") {
        latest.current.onBuilding?.();
        // Nothing to point at until there's a ring.
        const dial = root.current;
        if (dial) dial.dataset.building = "";
        built = setTimeout(() => { delete dial?.dataset.building; }, 4300);
      }
    }).catch(show);
    return () => {
      gone = true;
      clearTimeout(overdue);
      clearTimeout(built);
      show();
      engine.current = null;
      giveBack();
    };
  }, [still, gaveUp, placeKnob]);

  // The bell. Dragging past one counts, and so does being here when it goes. Coming back to the page afterwards doesn't.
  useEffect(() => {
    let before = readClock().minutes;
    const bells = () => [...new Set(latest.current.day?.blocks.flatMap((b) => [b.start, b.end]) ?? [])];
    const onTick = () => {
      placeKnob();
      if (scrubbedTo() !== null) return;
      const { minutes } = readClock();
      const from = before;
      before = minutes;
      const { live: on, arcs: a } = latest.current;
      if (!on || !a || document.hidden || minutes <= from || minutes - from > 0.6) return;
      const bell = bells().find((b) => b > from && b <= minutes);
      if (bell !== undefined) engine.current?.ring(timeToAngle(a, bell));
    };
    let dragged: number | null = null;
    const onScrub = () => {
      placeKnob();
      engine.current?.nudge();
      const to = scrubbedTo();
      const from = dragged;
      dragged = to;
      const { arcs: a } = latest.current;
      if (to === null || from === null || !a || !drag.current) return;
      const bell = bells().find((b) => (b > from && b <= to) || (b < from && b >= to));
      if (bell === undefined) return;
      engine.current?.ring(timeToAngle(a, bell), 0.7);
      buzz();
    };
    placeKnob();
    const stop = [subscribeClock(onTick), subscribeScrub(onScrub)];
    return () => stop.forEach((s) => s());
  }, [placeKnob]);
  useEffect(() => { placeKnob(); engine.current?.nudge(); }, [ring, placeKnob]);

  // Another day: the ring goes round to it, the way the days go.
  const was = useRef({ showing, chosen });
  useEffect(() => {
    const from = was.current;
    was.current = { showing, chosen };
    if (from.showing && showing && from.showing !== showing && (from.chosen || chosen) && engine.current) {
      const by = showing > from.showing ? 1 : -1;
      engine.current.turn(by);
      ringTurns(by);
    }
  }, [showing, chosen]);

  // ---- Dragging
  // Chrome leaves `touch-action` out of shapes inside an SVG, and would scroll the page away with the ring. This says it's taken.
  const track = useRef<SVGCircleElement>(null);
  const draggable = Boolean(arcs);
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const take = (event: TouchEvent) => { if (event.cancelable) event.preventDefault(); };
    el.addEventListener("touchstart", take, { passive: false });
    return () => el.removeEventListener("touchstart", take);
  }, [draggable]);
  const angleOf = (event: PointerEvent) => {
    const box = root.current!.getBoundingClientRect();
    return ((Math.atan2(event.clientX - box.left - box.width / 2, box.top + box.height / 2 - event.clientY) * 180) / Math.PI + 360) % 360;
  };
  const start = (event: PointerEvent) => {
    if (event.button || !arcs) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const angle = angleOf(event);
    drag.current = { angle, last: angle };
    root.current!.dataset.dragging = "";
    buzz();
    scrubTo(angleToTime(arcs, angle));
    onDragged?.();
  };
  const move = (event: PointerEvent) => {
    if (!drag.current || !arcs) return;
    // Follow the turn rather than the angle, so going past the top stops at the end of the day instead of starting it again.
    const angle = angleOf(event);
    drag.current.angle += ((angle - drag.current.last + 540) % 360) - 180;
    drag.current.last = angle;
    scrubTo(angleToTime(arcs, Math.min(360, Math.max(0, drag.current.angle))));
  };
  const home = () => (live || !arcs ? null : arcs[0].start);
  const end = () => {
    if (!drag.current) return;
    drag.current = null;
    delete root.current?.dataset.dragging;
    letGo(home());
  };
  const onKeyDown = (event: KeyboardEvent) => {
    if (!arcs || !range || !day) return;
    if (event.key === "Escape" && scrubbedTo() !== null) {
      event.preventDefault();
      return letGo(home());
    }
    const at = scrubbedTo() ?? (live ? readClock().minutes : arcs[0].start);
    const bells = [...new Set(day.blocks.flatMap((b) => [b.start, b.end]))];
    const to = {
      ArrowRight: at + 5, ArrowUp: at + 5, ArrowLeft: at - 5, ArrowDown: at - 5,
      PageUp: bells.find((b) => b > at + 0.01) ?? range.to, PageDown: bells.findLast((b) => b < at - 0.5) ?? range.from,
      Home: range.from, End: range.to,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    scrubTo(Math.min(range.to, Math.max(range.from, Math.round(to))));
    onDragged?.();
  };

  const look = scrubMinute !== null && day && arcs ? lookAt(day.blocks, arcs, day.known, scrubMinute) : lookOf(ring, minute);
  const value = Math.round(Math.min(range?.to ?? 0, Math.max(range?.from ?? 0, scrubMinute ?? (live ? minute : (arcs?.[0].start ?? 0)))));

  return (
    <div ref={root} className="dial" data-knob={live ? "" : undefined}>
      <div ref={field} className="dial__field"><StillRing look={look} /></div>
      {arcs && range && (
        <>
          <svg className="dial__track" viewBox="0 0 100 100" aria-hidden="true">
            <circle ref={track} cx="50" cy="50" r="43.7" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} />
          </svg>
          <div
            ref={slider} role="slider" tabIndex={0} className="dial__slider" aria-label="Time of day" onKeyDown={onKeyDown} onBlur={() => letGo(home())}
            aria-valuemin={range.from} aria-valuemax={range.to} aria-valuenow={value} aria-valuetext={describe(scrubMinute)}
          />
          <span ref={knob} className="dial__knob" aria-hidden="true" />
        </>
      )}
      <div className="dial__face">{children}</div>
      {over}
    </div>
  );
};
