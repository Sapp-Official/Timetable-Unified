"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import type { Task } from "@/lib/api/contract";
import { setTaskDone } from "@/lib/client/app";
import { nameOf, nowIn, roomOf, type Block } from "@/lib/client/day";
import { listTime, plural, sayRoom } from "@/lib/client/format";
import { wantsLess } from "@/lib/client/motion";
import { useScrub } from "../ring/scrub";
import { cx } from "../ui/cx";
import { SubjectTile } from "./SubjectTile";
import { TaskTick } from "./TaskTick";
import { openSubject } from "./ui-state";
import "./day-list.css";

type Props = {
  blocks: Block[];
  known: boolean;
  /** Minutes past midnight if this is today, or null. */
  minutes: number | null;
  clock24: boolean;
  tasks?: Map<string, Task[]>;
  /** Folds finished classes into one line, for small screens. */
  fold?: boolean;
  onUnfold?: () => void;
};

/** A task due at the start of a class, under that class. */
const TaskLine = ({ task }: { task: Task }) => (
  <li className="relative z-10 flex items-center gap-2.5 py-1 text-small">
    <TaskTick task={task} onChange={(done) => setTaskDone(task, done)} className="scale-90" />
    <span className={cx("min-w-0 [overflow-wrap:anywhere]", task.doneAt && "line-through opacity-60")}>{task.title}</span>
  </li>
);

type State = "done" | "now" | "next" | "ahead";
/** What a row's colour is doing: simply there, pouring in from the class before, or draining out towards the next. */
type Flow = "still" | "in" | "out";

const Class = ({ block, known, state, flow, progress, clock24, tasks = [] }: { block: Block; known: boolean; state: State; flow: Flow; progress: number; clock24: boolean; tasks?: Task[] }) => {
  const { subject, lesson } = block;
  const name = nameOf(block, known);
  const room = roomOf(block);
  const now = state === "now";
  const filled = now || state === "next";
  return (
    <li className="day__row" data-row={block.id} data-state={state} data-subject={filled || flow === "out" ? (subject?.colour ?? undefined) : undefined} aria-current={now ? "time" : undefined}>
      {(filled || flow === "out") && (
        <span aria-hidden className={cx("day__fill", !subject && "day__fill--plain")} data-flow={flow} style={{ "--progress": flow === "out" ? 1 : state === "next" ? 0 : progress } as CSSProperties}><span className="day__pour" /></span>
      )}
      <span className="day__time">{listTime(block.start, clock24)}</span>
      <SubjectTile colour={subject?.colour} strong={now} className={state === "done" ? "opacity-55" : undefined}>{block.number?.replace("-", "–")}</SubjectTile>
      <span className="day__name">
        {subject ? (
          <button type="button" onClick={() => openSubject(subject.id)} className="day__open">{name}</button>
        ) : (
          <span className={cx("text-lead font-medium", !now && "text-fg-2")}>{name}</span>
        )}
        {lesson?.teacher && <span className="day__teacher">{lesson.teacher}</span>}
      </span>
      {room && <span className={cx("day__room", room.length > 6 && "day__room--long")}>{sayRoom(room) !== room && <span className="sr-only">Room </span>}{room}</span>}
      {tasks.length > 0 && <ul className="day__tasks">{tasks.map((t) => <TaskLine key={t.id} task={t} />)}</ul>}
    </li>
  );
};

const Break = ({ block, state, clock24 }: { block: Block; state: State; clock24: boolean }) => (
  <li className="day__break" data-state={state} aria-current={state === "now" ? "time" : undefined}>
    <span className="day__time">{listTime(block.start, clock24)}</span>
    <span className="day__breakname">
      {block.kind === "home" && (
        <svg viewBox="0 0 16 16" aria-hidden className="size-3.5 shrink-0"><path d="M8 1.5 13.6 4.75v6.5L8 14.5 2.4 11.25v-6.5Z" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
      )}
      {block.label}
    </span>
    {/* Roll call is in a room. Lunch isn't. */}
    {roomOf(block) ? (
      <span className="day__room">{sayRoom(roomOf(block)!) !== roomOf(block) && <span className="sr-only">Room </span>}{roomOf(block)}</span>
    ) : (
      <span className="day__breaktime">{state === "now" ? "Now" : `${block.end - block.start} min`}</span>
    )}
  </li>
);

/** How long the colour takes to get from one class to the next. */
const POUR = 820;

/**
 * Which class has the colour: the one that's on, or, on the way between two, the one that's next. When the bell moves it, it
 * drains out of one row and into the other.
 */
const useFlow = (holder: string | null, scrubbing: boolean) => {
  const [flow, setFlow] = useState<{ holder: string | null; from: string | null; moving: boolean }>({ holder, from: null, moving: false });
  if (flow.holder !== holder) setFlow({ holder, from: flow.holder, moving: !scrubbing && !wantsLess() });
  // Dragging the ring moves the colour itself, and letting go shouldn't pour it in again.
  else if (scrubbing && flow.moving) setFlow({ holder, from: null, moving: false });
  useEffect(() => {
    if (!flow.from) return;
    const timer = setTimeout(() => setFlow((f) => ({ ...f, from: null })), POUR);
    return () => clearTimeout(timer);
  }, [flow.from, flow.holder]);
  return (id: string): Flow => (!flow.moving ? "still" : flow.holder === id ? "in" : flow.from === id ? "out" : "still");
};

/** When finished classes fold away, what's left slides up to its new place instead of jumping there. */
const useSlide = (count: number) => {
  const list = useRef<HTMLOListElement>(null);
  const before = useRef<{ count: number; tops: Map<string, number> }>({ count, tops: new Map() });
  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const tops = new Map([...el.querySelectorAll<HTMLElement>("[data-row]")].map((row) => [row.dataset.row!, row.offsetTop]));
    const was = before.current;
    before.current = { count, tops };
    if (count <= was.count || !was.count || wantsLess()) return;
    const kept = [...tops].find(([id]) => was.tops.has(id));
    const by = kept ? was.tops.get(kept[0])! - kept[1] : 0;
    if (by > 0) el.animate({ transform: [`translateY(${by}px)`, "none"] }, { duration: 360, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
  });
  return list;
};

/** A day as rows: when, what, who, where. */
export const DayList = ({ blocks, known, minutes, clock24, tasks, fold, onUnfold }: Props) => {
  // Dragging the ring moves the filled row. It only renders when that lands on something else.
  const pointed = useScrub((m) => (m === null ? null : (nowIn(blocks, m, known).block?.id ?? "")));
  const scrubbing = pointed !== null;
  const at = minutes === null ? null : nowIn(blocks, minutes, known);
  const heading = at?.phase === "gap" && at.next?.kind === "class" ? at.next.id : null;
  const flowOf = useFlow(at?.block?.kind === "class" ? at.block.id : heading, scrubbing);
  const stateOf = (block: Block): State => {
    if (scrubbing) return pointed === block.id ? "now" : "ahead";
    if (minutes === null) return "ahead";
    return at?.block?.id === block.id ? "now" : heading === block.id ? "next" : block.end <= minutes ? "done" : "ahead";
  };
  // One that's only just finished stays until its colour has gone.
  const earlier = fold && minutes !== null ? blocks.filter((b) => b.end <= minutes && flowOf(b.id) !== "out") : [];
  const classes = earlier.filter((b) => b.kind === "class").length;
  const hidden = earlier.length > 1 ? new Set(earlier.map((b) => b.id)) : null;
  const list = useSlide(hidden?.size ?? 0);
  return (
    <ol ref={list} className="day">
      {hidden && (
        <li>
          <button type="button" onClick={onUnfold} className="press -ml-1.5 flex min-h-11 items-center gap-1.5 rounded-lg px-1.5 text-small font-medium text-fg-3 hover:text-fg">
            <ChevronDown size={15} aria-hidden />
            {plural(classes, "earlier class", "earlier classes")}
          </button>
        </li>
      )}
      {blocks.filter((b) => !hidden?.has(b.id)).map((block) =>
        block.kind === "class" ? (
          <Class key={block.id} block={block} known={known} state={stateOf(block)} flow={scrubbing ? "still" : flowOf(block.id)} progress={scrubbing ? 1 : (at?.progress ?? 0)} clock24={clock24} tasks={block.ids.flatMap((id) => tasks?.get(id) ?? [])} />
        ) : (
          <Break key={block.id} block={block} state={stateOf(block)} clock24={clock24} />
        ),
      )}
    </ol>
  );
};
