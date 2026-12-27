import { useSyncExternalStore } from "react";
import type { Bundle, ProfilePatch, Task } from "@/lib/api/contract";
import type { Timetable } from "@/lib/timetable/types";
import { pretendTime } from "./clock";
import { applyOps, type AppState, type Op } from "./store";

/**
 * Admins can play every small surprise from Admin, Surprises, without waiting for the day it happens. While one is playing, this
 * device alone has a pretend clock and a pretend student. Nothing is saved, nothing is sent, and closing or reloading the page
 * ends it, because all of it is held here in memory.
 *
 * The scenes themselves are in `components/admin/scenes.ts`, which only the admin page loads.
 */

/** Part of a scene's time. It runs at `speed` from `at` until `until`, then the next one starts. */
export type Leg = { at: string; speed?: number; until?: string };
export type Stage = {
  /** Does nothing more if the scene is stopped or played again while it's waiting. */
  wait: (ms: number) => Promise<void>;
};
/** Things that happen once, by the name they're remembered under. */
export const ONCE = { gathered: "synchron:gathered", built: "synchron:first-day", moon: "synchron:moon", bee: "synchron:bee", pet: "synchron:pet" } as const;
export type Scene = {
  id: string;
  name: string;
  /** When a student would see it. */
  when: string;
  path: "/today" | "/week" | "/tasks";
  legs: Leg[];
  bundle: (real: Bundle) => Bundle;
  /** One of the things that only happens once, which should happen now. */
  once?: (typeof ONCE)[keyof typeof ONCE];
  /** Something to try while it's playing. */
  tip?: string;
  /** What happens by itself once the page is up. */
  act?: (stage: Stage) => Promise<void> | void;
};
export type Simulation = { scene: Scene; scenes: Scene[]; arrived: boolean };

let playing: Simulation | null = null;
let state: AppState | null = null;
/** Goes up each time one is played on a page that's already open, so the page can start again from nothing. */
let run = 0;
let timers: ReturnType<typeof setTimeout>[] = [];
const watchers = new Set<() => void>();
const readers = new Set<() => void>();
const tell = (who: Set<() => void>) => who.forEach((f) => f());

const change = (op: Op extends infer O ? (O extends Op ? Omit<O, "id"> : never) : never) => {
  if (!state?.bundle) return;
  state = { ...state, bundle: applyOps(state.bundle, [{ ...op, id: "pretend" } as Op]) };
  tell(readers);
};

/** Stands in for the store. Changes go as far as this and no further. */
export const pretend = {
  get: () => state,
  subscribe: (reader: () => void) => {
    readers.add(reader);
    return () => void readers.delete(reader);
  },
  saveTask: (task: Task) => change({ kind: "task", task }),
  deleteTask: (taskId: string) => change({ kind: "task-delete", taskId }),
  patchProfile: (patch: ProfilePatch) => change({ kind: "profile", patch }),
  dismiss: (announcementId: string) => change({ kind: "dismiss", announcementId }),
  saveTimetable: async (timetable: Timetable | null) => {
    if (!state?.bundle) return;
    state = { ...state, bundle: { ...state.bundle, timetable } };
    tell(readers);
  },
  refresh: () => new Promise<void>((done) => setTimeout(done, 700)),
};

const cancel = () => {
  timers.forEach(clearTimeout);
  timers = [];
};
const later = (ms: number, then: () => void) => void timers.push(setTimeout(then, ms));

const playLeg = (legs: Leg[], i: number) => {
  const { at, speed = 1, until } = legs[i];
  const length = pretendTime(at, speed, until);
  if (legs[i + 1] && length !== null) later(length, () => playLeg(legs, i + 1));
};

/** The page it plays on is up. Its clock starts, and whatever it does by itself. */
export const arrive = () => {
  if (!playing) return;
  cancel();
  playing = { ...playing, arrived: true };
  playLeg(playing.scene.legs, 0);
  // Left waiting for good if it's cancelled, which is the same as not carrying on.
  void playing.scene.act?.({ wait: (ms) => new Promise((done) => later(ms, done)) });
  tell(watchers);
};

/** Sets a scene up. `here` is the page that's open: if it's already the right one, it starts straight away. */
export const play = (scene: Scene, scenes: Scene[], real: Bundle, here: string) => {
  cancel();
  clearTimeout(ending);
  state = { status: "ready", bundle: scene.bundle(real), offline: false, waiting: 0, syncedAt: Date.now(), message: null };
  pretendTime(scene.legs[0].at, scene.legs[0].speed);
  const already = here === scene.path;
  if (already) run += 1;
  playing = { scene, scenes, arrived: false };
  tell(readers);
  if (already) arrive();
  else tell(watchers);
};

let ending: ReturnType<typeof setTimeout> | undefined;
/** Ends it in a moment, in case the page it's on its way back to never turns up. */
export const stopSoon = () => {
  clearTimeout(ending);
  ending = setTimeout(stopPlaying, 1500);
};
export const stopPlaying = () => {
  clearTimeout(ending);
  if (!playing) return;
  cancel();
  playing = null;
  state = null;
  pretendTime(null);
  tell(readers);
  tell(watchers);
};

const watch = (watcher: () => void) => {
  watchers.add(watcher);
  return () => void watchers.delete(watcher);
};
export const useSimulation = (): Simulation | null => useSyncExternalStore(watch, () => playing, () => null);
export const useRun = () => useSyncExternalStore(watch, () => run, () => 0);

export const isPlaying = () => playing !== null;

/**
 * For things that happen once a day, or once a term. True the first time it's asked about `value`, and remembered on this device.
 * In a simulation it's up to the scene, and nothing is remembered.
 */
export const firstTime = (key: string, value: string, remember = true): boolean => {
  if (playing) return playing.scene.once === key;
  try {
    if (localStorage.getItem(key) === value) return false;
    if (remember) localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
};
