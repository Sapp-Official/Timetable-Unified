import { afterEach, describe, expect, it, vi } from "vitest";
import { ANIMATIONS, EARLIER, PETS, SCENES, SURPRISES } from "@/components/admin/scenes";
import { pathOf } from "@/components/moments/bee";
import { inMaths, isBeeDay, isPiTime } from "@/components/moments/when";
import { angleToTime, fiveArcs, lookOf, reachOf, timeToAngle } from "@/components/ring/day-arcs";
import type { Bundle } from "@/lib/api/contract";
import { sghs } from "@/lib/schools/sghs";
import { nextSchoolDay, resolveDay, type Context } from "@/lib/timetable/engine";
import { sampleTimetable } from "@/lib/timetable/fixtures";
import { addDays, toMinutes, weekdayOf } from "@/lib/timetable/time";
import type { Timetable } from "@/lib/timetable/types";
import { patchPrefs, setTaskDone, store } from "./app";
import { fromSydney, nowMs, readClock } from "./clock";
import { isFirstDay, isLastDay, toBlocks, todayView } from "./day";
import { arrive, firstTime, isPlaying, ONCE, play, stopPlaying, type Scene } from "./simulation";

const context = (timetable: Timetable = sampleTimetable(2027)): Context => ({ school: sghs.defaults, timetable, yearGroup: 9 });
const at = (text: string, timetable?: Timetable) => {
  const [date, clock] = text.split(" ");
  return todayView({ context: context(timetable), now: { date, minutes: toMinutes(clock) } });
};
const look = (text: string, timetable?: Timetable) => { const view = at(text, timetable); return lookOf(view.ring, view.now.minutes); };

describe("the first and last days of a term", () => {
  it("knows them, whatever day the term starts on", () => {
    const day = (date: string) => resolveDay(context(), date);
    expect(["2027-02-03", "2027-02-04", "2027-04-29"].map((d) => isFirstDay(context(), day(d)))).toEqual([true, false, true]);
    expect(["2027-04-08", "2027-04-09", "2027-04-10", "2027-12-17"].map((d) => isLastDay(context(), day(d)))).toEqual([false, true, false, true]);
  });
  it("counts from the first day with school on it", () => {
    const staffDay = { ...context(), school: { ...sghs.defaults, days: [{ date: "2027-02-03", type: "off" as const, label: "Staff day" }] } };
    expect(["2027-02-03", "2027-02-04"].map((d) => isFirstDay(staffDay, resolveDay(staffDay, d)))).toEqual([false, true]);
  });
  it("says welcome back until the first bell", () => {
    expect(at("2027-02-03 08:20")).toMatchObject({ title: "Welcome back", subtitle: "Wednesday 3 February, week 2B", firstDay: true });
    expect(at("2027-02-03 09:20").title).toBe("Wednesday");
    expect(at("2027-02-04 08:20").title).toBe("Thursday");
  });
  it("turns the ring gold through the last class, and leaves it that way", () => {
    const golds = (text: string) => look(text).arcs.map((a) => Number((a.gold ?? 0).toFixed(1)));
    expect(golds("2027-04-09 13:00")).toEqual([0, 0, 0, 0, 0]);
    expect(golds("2027-04-09 14:50")).toEqual([1, 1, 0.2, 0, 1]);
    expect(golds("2027-04-09 15:19")).toEqual([1, 1, 1, 1, 1]);
    expect(golds("2027-04-09 18:00")).toEqual([1, 1, 1, 1, 1]);
    expect(golds("2027-04-08 15:19")).toEqual([0, 0, 0, 0, 0]); // any other afternoon
    expect(golds("2027-04-10 12:00")).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("a double", () => {
  const scene = SURPRISES.find((s) => s.id === "double")!;
  const timetable = scene.bundle({ school: sghs.defaults, user: { prefs: {} } } as Bundle).timetable!;
  const blocks = toBlocks(resolveDay(context(timetable), "2027-02-09").slots);
  const arcs = fiveArcs(blocks, true)!;
  it("is two arcs that run together", () => {
    expect(blocks[0]).toMatchObject({ number: "1-2", start: 535, end: 660 });
    expect(arcs.map((a) => Boolean(a.joined))).toEqual([true, false, false, false, false]);
    expect([reachOf(arcs, 0), reachOf(arcs, 1)]).toEqual([{ back: 29.2, on: 36 }, { back: 36, on: 29.2 }]);
  });
  it("has no gap in the middle to drag across", () => {
    const middle = (535 + 660) / 2;
    expect(timeToAngle(arcs, middle - 0.001)).toBeCloseTo(72, 1);
    expect(timeToAngle(arcs, middle + 0.001)).toBeCloseTo(72, 1);
    for (const m of [540, 590, 605, 650, 700]) expect(angleToTime(arcs, timeToAngle(arcs, m))).toBeCloseTo(m, 6);
  });
  it("stays lit from one half into the other", () => {
    const now = lookOf({ kind: "day", blocks, known: true, live: true }, 640).arcs;
    expect(now[0]).toMatchObject({ lit: 1, joined: true });
    expect(now[0].elapsed).toBeGreaterThan(1);
    expect(now[1].lit).toBe(1);
  });
  it("leaves an ordinary day, and a short one, looking like the logo", () => {
    const ordinary = toBlocks(resolveDay(context(), "2027-02-09").slots);
    expect(fiveArcs(ordinary, true)!.some((a) => a.joined)).toBe(false);
    expect(fiveArcs(ordinary.slice(0, 1), true)!.some((a) => a.joined)).toBe(false);
  });
});

describe("pi and the bee", () => {
  it("is pi for three seconds, in Maths", () => {
    const seconds = (s: number) => isPiTime(15 * 60 + 14 + s / 60);
    expect([14, 15, 17.9, 18].map(seconds)).toEqual([false, true, true, false]);
    expect(isPiTime(3 * 60 + 14.25)).toBe(false);
    expect([at("2027-02-05 15:14"), at("2027-02-08 15:14"), at("2027-02-05 08:00")].map(inMaths)).toEqual([true, false, false]);
  });
  it("sends the bee out now and then", () => {
    const hives: string[] = [];
    for (let d = "2027-02-03"; d <= "2027-12-17"; d = addDays(d, 1)) if (resolveDay(context(), d).status === "school" && weekdayOf(d) !== 4) hives.push(d);
    const days = hives.filter(isBeeDay).length;
    expect(days).toBeGreaterThan(5);
    expect(days).toBeLessThan(hives.length / 8);
  });
  it("brings it home to where it started", () => {
    const [start, middle, end] = [0, 7.5, 15].map((t) => pathOf(t, 0.5));
    expect(start).toMatchObject({ angle: 0.5, reach: 1, up: 0 });
    expect(end.angle).toBeCloseTo(0.5 + Math.PI * 2);
    expect([end.reach, middle.up]).toEqual([1, 1]);
    for (let t = 0; t <= 15; t += 0.1) expect(Math.abs(pathOf(t, 0).reach - 1)).toBeLessThan(0.3); // clear of the words
  });
});

describe("playing one from Admin", () => {
  const real = { school: sghs.defaults, timetable: sampleTimetable(2026), tasks: [], announcements: [], user: { id: "u1", name: "Imogen", role: "admin", yearGroup: 9, prefs: { theme: "dark", flipWeeks: true } } } as unknown as Bundle;
  const find = (id: string) => SCENES.find((s) => s.id === id)!;
  afterEach(() => { stopPlaying(); vi.useRealTimers(); vi.restoreAllMocks(); });

  it("reads and writes a pretend student, and sends nothing", async () => {
    const sent = vi.spyOn(globalThis, "fetch");
    const before = store.get();
    const kept = JSON.stringify(real);
    play(find("task"), SCENES, real, "/admin/surprises");
    expect(isPlaying()).toBe(true);
    const [task] = store.get().bundle!.tasks;
    setTaskDone(task, true);
    patchPrefs({ theme: "light" });
    await store.saveTimetable(null);
    store.deleteTask(store.get().bundle!.tasks[1].id);
    expect(store.get().bundle).toMatchObject({ timetable: null, user: { name: "Imogen", prefs: { theme: "light", flipWeeks: false } } });
    expect(store.get().bundle!.tasks).toHaveLength(3);
    expect(store.get().bundle!.tasks[0].doneAt).not.toBeNull();
    stopPlaying();
    expect(store.get()).toBe(before);
    expect(JSON.stringify(real)).toBe(kept);
    expect(sent).not.toHaveBeenCalled();
  });
  it("moves this device's clock, a stretch at a time, and puts it back", () => {
    vi.useFakeTimers({ now: new Date("2026-12-27T01:00:00Z") });
    const scene = find("changing-class");
    play(scene, SCENES, real, scene.path);
    expect(readClock().date).toBe("2027-02-08");
    vi.advanceTimersByTime(6000);
    expect(nowMs()).toBeCloseTo(fromSydney("2027-02-08T09:55:02")!, -2);
    vi.advanceTimersByTime(1000 + 294_000 / 70 + 1000); // the hurried part, and a second at the usual speed
    expect(Math.abs(nowMs() - fromSydney("2027-02-08T09:59:58")!)).toBeLessThan(200);
    stopPlaying();
    expect(nowMs()).toBe(Date.now());
  });
  it("does nothing more once it's stopped", async () => {
    vi.useFakeTimers();
    let carriedOn = false;
    const scene: Scene = { ...find("week"), act: async ({ wait }) => { await wait(500); carriedOn = true; } };
    play(scene, [scene], real, scene.path);
    stopPlaying();
    await vi.advanceTimersByTimeAsync(5000);
    expect(carriedOn).toBe(false);
    play(scene, [scene], real, "/admin/surprises");
    await vi.advanceTimersByTimeAsync(5000);
    expect(carriedOn).toBe(false); // not until its page is up
    arrive();
    await vi.advanceTimersByTimeAsync(600);
    expect(carriedOn).toBe(true);
  });
  it("only counts as the first time for the scene that's about it", () => {
    play(find("bee"), SCENES, real, "/today");
    expect([firstTime(ONCE.bee, "x"), firstTime(ONCE.bee, "x"), firstTime(ONCE.built, "x")]).toEqual([true, true, false]);
  });

  it("has a scene for everything, each on a day that shows it", () => {
    expect(new Set(SCENES.map((s) => s.id)).size).toBe(SCENES.length);
    expect(SCENES).toHaveLength(SURPRISES.length + PETS.length + ANIMATIONS.length + EARLIER.length);
    const states = Object.fromEntries(SCENES.map((scene) => {
      const { school, timetable, user } = scene.bundle(real);
      const [date, clock] = scene.legs[0].at.split("T");
      return [scene.id, todayView({ context: { school, timetable, yearGroup: user.yearGroup!, flipWeeks: user.prefs.flipWeeks }, now: { date, minutes: toMinutes(clock.slice(0, 5)) } })];
    }));
    expect(states["first-day"]).toMatchObject({ firstDay: true, state: "before" });
    expect(states.pi).toMatchObject({ state: "class", focus: { above: "Mathematics" } });
    expect(states.bee.state).toBe("home");
    expect(states.double.blocks[0].ids).toEqual(["1", "2"]);
    expect(states["last-period"]).toMatchObject({ lastDay: true, state: "class" });
    expect(states.moon.night).not.toBeNull();
    expect(weekdayOf(states.friday.today.date)).toBe(5);
    expect(nextSchoolDay(context(), "2027-04-10")?.date).toBe("2027-04-29");
    // A leg that ends has another after it, or the clock would run on at speed.
    for (const { legs } of SCENES) legs.forEach((leg, i) => expect(Boolean(leg.until)).toBe(i < legs.length - 1));
  });
});
