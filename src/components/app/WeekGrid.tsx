"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { roomOf, type Block } from "@/lib/client/day";
import { dayMonth, listTime, sayRoom } from "@/lib/client/format";
import { wantsLess } from "@/lib/client/motion";
import { spanOf, type WeekDay } from "@/lib/client/week";
import { cx } from "../ui/cx";
import "./week-grid.css";

export type Pick = { day: WeekDay; block: Block };
type Shared = {
  /** The timetable covers this week, so an empty period is free. */
  known?: boolean;
  clock24?: boolean;
  onPick?: (pick: Pick) => void;
  /** Blocks to draw attention to, as `${weekday}${slotId}`, and why. */
  flags?: Map<string, string>;
  /** Tasks due in a class, as `${date}${slotId}`. */
  due?: Map<string, number>;
  /** Marks today and what's on now. */
  now?: { date: string; minutes: number } | null;
  /** What to call an empty slot that can be picked. */
  emptyLabel?: string;
};

/** The same class, with the same teacher in the same room at the same time, as far as anyone can see. */
const faceOf = (day: WeekDay, block: Block, { known = true, due, now }: Shared) => {
  const live = now?.date === day.date && now !== null && now !== undefined && now.minutes >= block.start && now.minutes < block.end;
  const tasks = day.date ? block.ids.reduce((n, id) => n + (due?.get(`${day.date}${id}`) ?? 0), 0) : 0;
  return JSON.stringify([block.start, block.end, block.kind, block.label, block.subject?.id, block.lesson?.teacher, block.lesson?.room, known, live, tasks, Boolean(day.off)]);
};

/** Long enough for the last class on a Friday to finish turning. */
const TURN = 640;
export type Turned = { days: WeekDay[]; shared: Shared };
/**
 * The other week. Classes that are in both stay exactly where they are, and the rest flip over: these are the ones that are on
 * their way out. `key` is what makes it a different week, rather than the same one a minute later.
 */
export const useTurn = (key: string, days: WeekDay[], shared: Shared): Turned | null => {
  const [state, setState] = useState<{ key: string; days: WeekDay[]; shared: Shared; from: Turned | null }>({ key, days, shared, from: null });
  if (state.key !== key) setState({ key, days, shared, from: wantsLess() ? null : { days: state.days, shared: state.shared } });
  else if (state.days !== days || state.shared.now?.minutes !== shared.now?.minutes || state.shared.due !== shared.due) setState({ ...state, days, shared });
  const { from } = state;
  useEffect(() => {
    if (!from) return;
    const timer = setTimeout(() => setState((s) => (s.from === from ? { ...s, from: null } : s)), TURN);
    return () => clearTimeout(timer);
  }, [from]);
  return state.key === key ? from : null;
};

/** One day's classes. While the week's turning over, the old ones that aren't in the new week are there as well, on their way out. */
const Classes = ({ day, from, old, ...shared }: Shared & { day: WeekDay; from: number; old?: { day: WeekDay; shared: Shared } | null }) => {
  const faces = day.blocks.map((block) => faceOf(day, block, shared));
  const before = old ? old.day.blocks.map((block) => faceOf(old.day, block, old.shared)) : null;
  return (
    <>
      {day.blocks.map((block, i) => <Item key={`${block.id}${faces[i]}`} day={day} block={block} from={from} {...shared} flip={before && !before.includes(faces[i]) ? "in" : undefined} />)}
      {old && before && old.day.blocks.map((block, i) => !faces.includes(before[i]) && <Item key={`old${block.id}${before[i]}`} day={old.day} block={block} from={from} {...old.shared} onPick={undefined} flip="out" />)}
    </>
  );
};

const Item = ({ day, block, known = true, clock24 = false, onPick, flags, due, now, emptyLabel, from, flip }: Shared & { day: WeekDay; block: Block; from: number; flip?: "in" | "out" }) => {
  const { subject, lesson } = block;
  const live = now?.date === day.date && now !== null && now !== undefined && now.minutes >= block.start && now.minutes < block.end;
  // They go one after another, across the week and a little down the day.
  const wait = (day.weekday - 1) * 38 + ((block.start - from) / 60) * 14;
  const style = { "--at": block.start - from, "--for": block.end - block.start, "--progress": live ? (now.minutes - block.start) / (block.end - block.start) : 0, "--wait": flip && `${Math.round(wait)}ms` } as CSSProperties;
  if (block.kind !== "class" && !lesson?.room) {
    if (flip === "out") return null;
    return <div className="week__gap" style={style}><span className="sr-only">{block.label}, {listTime(block.start, clock24)} to {listTime(block.end, clock24)}</span></div>;
  }
  const flag = block.ids.map((id) => flags?.get(`${day.weekday}${id}`)).find(Boolean);
  const tasks = day.date ? block.ids.reduce((n, id) => n + (due?.get(`${day.date}${id}`) ?? 0), 0) : 0;
  const name = subject ? subject.name : known ? (emptyLabel ?? "Free") : (emptyLabel ?? block.label);
  const room = roomOf(block);
  const inside: ReactNode = (
    <>
      <span className="week__name">
        <span className="week__long">{name}</span>
      </span>
      {(room || lesson?.teacher) && (
        <span className="week__where">
          {room && <span>{sayRoom(room) !== room && <span className="sr-only">room </span>}{room}</span>}
          {lesson?.teacher && <span className="week__who">{lesson.teacher}</span>}
        </span>
      )}
      <span className="sr-only">, {day.name} {listTime(block.start, clock24)}{live ? ", now" : ""}{tasks ? `, ${tasks} due` : ""}{flag ? `, check this: ${flag}` : ""}</span>
      {tasks > 0 && <span aria-hidden className="week__due">{tasks}</span>}
      {flag && <span aria-hidden className="week__flag" title={flag} />}
    </>
  );
  const look = cx("week__block", !subject && "week__block--empty", live && "week__block--now", flag && "week__block--flag", block.end - block.start < 40 ? "week__block--short" : block.end - block.start < 55 && "week__block--tight");
  if (flip === "out") return <div aria-hidden data-subject={subject?.colour} data-flip="out" className={look} style={style}>{inside}</div>;
  return onPick && (subject || emptyLabel) ? (
    <button type="button" data-subject={subject?.colour} data-flip={flip} className={look} style={style} onClick={() => onPick({ day, block })}>{inside}</button>
  ) : (
    <div data-subject={subject?.colour} data-flip={flip} className={look} style={style}>{inside}</div>
  );
};

const NowLine = ({ day, from, minutes }: { day: WeekDay; from: number; minutes: number }) => {
  const inClass = day.blocks.some((b) => b.kind === "class" && minutes >= b.start && minutes < b.end);
  return <span aria-hidden className={cx("week__now", inClass && "week__now--dot")} style={{ "--at": minutes - from } as CSSProperties} />;
};

/** Five days side by side, as tall as they are long. For anywhere with 44rem to spare. */
export const WeekGrid = ({ days, className, turned, ...shared }: Shared & { days: WeekDay[]; className?: string; /** The week it's turning over from. */ turned?: Turned | null }) => {
  const { from, to } = spanOf(days);
  if (!Number.isFinite(from)) return null;
  const scale = days.reduce((longest, d) => (d.blocks.length > longest.blocks.length ? d : longest), days[0]).blocks;
  const { now, clock24 = false } = shared;
  return (
    <div className={cx("week", days.some((d) => d.note) && "week--notes", className)} style={{ "--long": to - from } as CSSProperties}>
      <div className="week__times" aria-hidden>
        <div className="week__head" />
        <div className="week__column">
          {scale.map((b) => (
            <span key={b.id} className={cx("week__time", b.kind !== "class" && "week__time--gap")} style={{ "--at": b.start - from, "--for": b.end - b.start } as CSSProperties}>
              {b.kind === "class" ? listTime(b.start, clock24) : b.label}
            </span>
          ))}
        </div>
      </div>
      {days.map((day, i) => {
        const today = now?.date === day.date && now !== null && now !== undefined;
        const running = today && !day.off;
        return (
          <section key={day.weekday} className="week__day" data-today={today ? "" : undefined} data-off={day.off ? "" : undefined} aria-label={[day.date ? `${day.name} ${dayMonth(day.date)}` : day.name, day.note].filter(Boolean).join(", ")}>
            <h2 className="week__head">
              <span className="font-medium">{day.name}</span>
              {day.date && <span key={day.date} className={cx("week__date", turned && "week__date--new")}>{Number(day.date.slice(8))}</span>}
              {day.note && <span className="week__note">{day.note}</span>}
            </h2>
            <div className="week__column">
              <Classes day={day} from={from} {...shared} now={running ? now : null} old={turned && { day: turned.days[i], shared: turned.shared }} />
              {running && now.minutes >= from && now.minutes < to && <NowLine day={day} from={from} minutes={now.minutes} />}
            </div>
          </section>
        );
      })}
    </div>
  );
};

/** One of those days on its own, for a phone. Times go beside it. */
export const DayColumn = ({ day, span, turned, ...shared }: Shared & { day: WeekDay; span: { from: number; to: number }; /** The same day of the week it's turning over from. */ turned?: Turned | null }) => {
  const { from, to } = span;
  const { clock24 = false } = shared;
  const now = day.off ? null : shared.now;
  return (
    <div className="week week--one" data-off={day.off ? "" : undefined} style={{ "--long": to - from } as CSSProperties}>
      <div className="week__times" aria-hidden>
        <div className="week__column">
          {day.blocks.map((b) => (
            <span key={b.id} className={cx("week__time", b.kind !== "class" && "week__time--gap")} style={{ "--at": b.start - from, "--for": b.end - b.start } as CSSProperties}>
              {b.kind === "class" ? listTime(b.start, clock24) : ""}
            </span>
          ))}
        </div>
      </div>
      <div className="week__column">
        <Classes day={day} from={from} {...shared} now={now} old={turned && { day: turned.days[0], shared: turned.shared }} />
        {day.blocks.filter((b) => b.kind !== "class" && !b.lesson?.room).map((b) => (
          <span key={b.id} aria-hidden className="week__break" style={{ "--at": b.start - from, "--for": b.end - b.start } as CSSProperties}>{b.label}</span>
        ))}
        {now && now.date === day.date && now.minutes >= from && now.minutes < to && <NowLine day={day} from={from} minutes={now.minutes} />}
      </div>
    </div>
  );
};
