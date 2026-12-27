import type { Bundle, Task } from "@/lib/api/contract";
import { patchPrefs, store } from "@/lib/client/app";
import { ONCE, type Scene } from "@/lib/client/simulation";
import { spreadFrom } from "@/lib/client/spread";
import { resolveTheme } from "@/lib/client/theme-script";
import { sghs } from "@/lib/schools/sghs";
import { sampleTimetable } from "@/lib/timetable/fixtures";
import type { Timetable } from "@/lib/timetable/types";
import { pullByItself } from "../app/pull";
import { remarkFor } from "../moments/reloads";
import { spellIt } from "../moments/secret";
import type { Trick } from "../pet/brain";
import { askPet } from "../pet/ears";
import { holdRing, releaseRing } from "../ring/spin";
import { toast } from "../ui/Toast";

/**
 * Every small surprise and animation, as something an admin can play. Each is a made-up student at a chosen moment in 2027, on the
 * school's ordinary bells, so it plays the same way whatever has been changed since. The app does the rest itself: apart from
 * the clock, nothing here is special to the simulation.
 */

const stamp = "2027-01-01T00:00:00.000Z";
const task = (id: string, title: string, subjectId: string | null, due: string | null, dueSlotId: string | null = null): Task => ({ id, title, notes: "", subjectId, due, dueSlotId, doneAt: null, createdAt: stamp, updatedAt: stamp });
const TASKS = [
  task("play-1", "Finish exercise 7C", "mathematics", "2027-02-08", "4"),
  task("play-2", "Read chapters 4 and 5", "english", "2027-02-09"),
  task("play-3", "Bring a USB for the shoot", "visual-arts", "2027-02-10"),
  task("play-4", "Excursion form", null, "2027-02-12"),
];

const student = ({ timetable = sampleTimetable(2027), tasks = [], pet }: { timetable?: Timetable; tasks?: Task[]; pet?: Bundle["user"]["prefs"]["petKind"] } = {}) => (real: Bundle): Bundle => ({
  ...real,
  school: { ...real.school, ...sghs.defaults },
  timetable,
  tasks,
  announcements: [],
  user: { ...real.user, yearGroup: 9, prefs: { ...real.user.prefs, flipWeeks: false, ambient: true, pet: pet !== undefined, petKind: pet ?? "bunny", petName: "Mochi" } },
});

/** Maths first thing on a Tuesday, and then Maths again. */
const withDouble = (): Timetable => {
  const timetable = sampleTimetable(2027);
  const first = timetable.lessons.find((l) => l.week === "A" && l.weekday === 2 && l.slotId === "1")!;
  return { ...timetable, lessons: timetable.lessons.map((l) => (l.week === "A" && l.weekday === 2 && l.slotId === "2" ? { ...first, slotId: "2" } : l)) };
};

const press = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.offsetWidth > 0)?.click();

export const SURPRISES: Scene[] = [
  {
    id: "first-day", name: "First day back", when: "The first time the app’s opened on the first day of a term.",
    path: "/today", legs: [{ at: "2027-02-03T08:21" }], bundle: student(), once: ONCE.built,
  },
  {
    id: "pi", name: "Pi in Maths", when: "In Maths at 3:14 and 15 seconds in the afternoon, for three seconds.",
    path: "/today", legs: [{ at: "2027-02-05T15:14:11" }], bundle: student(), tip: "Watch the countdown.",
  },
  {
    id: "bee", name: "The bee", when: "About one Hive in twelve, a few seconds after opening Today. Everyone gets the same days.",
    path: "/today", legs: [{ at: "2027-02-08T14:07" }], bundle: student(), once: ONCE.bee, tip: "Give it a few seconds, then tap the bee.",
  },
  {
    id: "word", name: "The secret word", when: "Typing “synchron” on any page. On a phone, typing it into Search.",
    path: "/today", legs: [{ at: "2027-02-08T10:24" }], bundle: student(), tip: "You can type it yourself, too.",
    act: async ({ wait }) => { await wait(1000); spellIt(); },
  },
  {
    id: "double", name: "Double period", when: "Any day with the same class twice in a row. The two arcs run together.",
    path: "/today", legs: [{ at: "2027-02-09T09:31" }], bundle: student({ timetable: withDouble() }), once: ONCE.gathered,
    tip: "Drag round the ring, through the middle of the double.",
  },
  {
    id: "last-period", name: "Last period of term", when: "All through the last class of a term, up to the bell. This one’s sped up.",
    path: "/today", legs: [{ at: "2027-04-09T14:20:30", speed: 230, until: "2027-04-09T15:19:51" }, { at: "2027-04-09T15:19:51" }], bundle: student(),
    tip: "The bell goes at the end.",
  },
];

export const ANIMATIONS: Scene[] = [
  {
    id: "changing-class", name: "Changing class", when: "At every bell. The colour runs out of one class and into the next.",
    path: "/today", bundle: student(),
    legs: [{ at: "2027-02-08T09:54:56", until: "2027-02-08T09:55:03" }, { at: "2027-02-08T09:55:03", speed: 70, until: "2027-02-08T09:59:57" }, { at: "2027-02-08T09:59:57" }],
  },
  {
    id: "week", name: "Week A and B", when: "Switching weeks. Classes that are in both stay where they are.",
    path: "/week", legs: [{ at: "2027-02-08T10:24" }], bundle: student(), tip: "Switch between A and B yourself, too.",
    act: async ({ wait }) => { await wait(1100); press('[aria-label="Week B"]'); await wait(2200); press('[aria-label="Week A"]'); },
  },
  {
    id: "task", name: "Finishing a task", when: "Ticking anything off, on Today or in Tasks.",
    path: "/tasks", legs: [{ at: "2027-02-08T10:24" }], bundle: student({ tasks: TASKS }), tip: "Tick the others off yourself. The last one’s different.",
    act: async ({ wait }) => { await wait(1100); press('.task input[type="checkbox"]'); },
  },
  {
    id: "day", name: "Changing day", when: "Going to the next day or the one before.",
    path: "/today", legs: [{ at: "2027-02-08T10:24" }], bundle: student(), tip: "Use the arrows at the top yourself, too.",
    act: async ({ wait }) => {
      await wait(1300); press('[aria-label="Next day"]');
      await wait(1300); press('[aria-label="Next day"]');
      await wait(1500); press('[aria-label="Previous day"]');
      await wait(700); press('[aria-label="Previous day"]');
    },
  },
  {
    id: "theme", name: "Light and dark", when: "Changing the theme. It spreads out from what was pressed.",
    path: "/today", legs: [{ at: "2027-02-08T10:24" }], bundle: student(),
    act: async ({ wait }) => {
      const change = () => {
        const from = [...document.querySelectorAll('.side button[aria-haspopup], .tabs a[href="/settings"]')].find((el) => el.getBoundingClientRect().width > 0);
        const now = store.get().bundle?.user.prefs.theme;
        if (!from || !now) return;
        spreadFrom(from);
        patchPrefs({ theme: resolveTheme(now) === "dark" ? "light" : "dark" });
      };
      await wait(1100); change();
      await wait(2400); change();
    },
  },
  {
    id: "pull", name: "Pull to refresh", when: "Pulling Today down on a phone or tablet.",
    path: "/today", legs: [{ at: "2027-02-08T10:24" }], bundle: student(), tip: "On a phone, pull it down yourself, too.",
    act: async ({ wait }) => { await wait(1100); pullByItself(); },
  },
];

/** One after another, so none of them has to be waited for. */
const show = (tricks: [Trick, number][]): Scene["act"] => async ({ wait }) => {
  await wait(2600);
  for (const [trick, seconds] of tricks) { askPet<Trick>(trick); await wait(seconds * 1000 + 350); }
};
const TAP = "Pat it, hold it, pick it up, or throw it.";
const pet = (id: string, name: string, when: string, at: string, kind: NonNullable<Parameters<typeof student>[0]>["pet"], more: Partial<Scene> = {}): Scene => ({ id: `pet-${id}`, name, when, path: "/today", legs: [{ at }], bundle: student({ pet: kind }), tip: TAP, ...more });

/** The ring pet. It's off for everyone until they turn it on. */
export const PETS: Scene[] = [
  pet("hatch", "Hatching", "The first time it’s turned on, and when they pick another.", "2027-02-08T16:40", "bunny", { once: ONCE.pet }),
  pet("tricks", "Its tricks", "Whenever it feels like one, out of class.", "2027-02-08T16:40", "bunny", {
    act: show([["wave", 1.9], ["hop", 1.1], ["dance", 4.2], ["juggle", 4.4], ["bubble", 3.7], ["butterfly", 6], ["sneeze", 2.3], ["handstand", 3.4], ["rope", 4.6], ["hoop", 4.4], ["peek", 3.6], ["cartwheel", 1.2], ["tail", 2.8], ["think", 3.3], ["sing", 3.8], ["hiccup", 2.8], ["roll", 2.4], ["flop", 4.4], ["ball", 4.6], ["flip", 1], ["bow", 1.7], ["lap", 12]]),
  }),
  pet("morning", "Getting up", "Early on a school day.", "2027-02-08T07:10", "bear"),
  pet("class", "In class", "It does what they’re doing, quietly. This is Science.", "2027-02-08T09:20", "cat"),
  pet("art", "In Visual Arts", "Nineteen kinds of class have something of their own.", "2027-02-09T10:24", "sprout"),
  pet("moving", "Between classes", "It packs its bag.", "2027-02-08T09:54:57", "bunny"),
  pet("lunch", "Lunch", "At recess and both lunches.", "2027-02-08T13:50", "bear"),
  pet("hive", "Hive, with the bee", "It has honey, and it’ll watch the bee if there is one.", "2027-02-08T14:07", "bear", { once: ONCE.bee }),
  pet("bell", "The last bell", "The end of any school day.", "2027-02-08T15:19:55", "cat"),
  pet("spin", "Hanging on", "It holds on, and then it’s dizzy. Dragging the ring makes it run.", "2027-02-08T16:40", "sprout", { act: async ({ wait }) => { await wait(1600); holdRing(); await wait(1500); releaseRing(); } }),
  pet("evening", "Evening", "After seven, it lights a lantern.", "2027-02-08T20:10", "cat"),
  pet("night", "Asleep", "From half past nine. Pat it three times and it’ll get up for a bit.", "2027-02-08T22:10", "bunny", { tip: "Pat it three times." }),
  pet("summer", "Holidays", "Winter ones are different.", "2027-01-12T13:00", "sprout"),
  pet("xmas", "December", "Until Boxing Day.", "2027-12-06T13:35", "bear"),
];

export const EARLIER: Scene[] = [
  {
    id: "friday", name: "The Friday bell", when: "The last bell of the week, for anyone on Today.",
    path: "/today", legs: [{ at: "2027-02-12T15:19:52" }], bundle: student(), tip: "Eight seconds to go.",
  },
  {
    id: "hive", name: "The honeycomb", when: "Every Hive.",
    path: "/today", legs: [{ at: "2027-02-08T14:04:56" }], bundle: student(),
  },
  {
    id: "moon", name: "The moon", when: "The first time the app’s open after midnight, once a night.",
    path: "/today", legs: [{ at: "2027-02-09T00:04" }], bundle: student(), once: ONCE.moon,
  },
  {
    id: "wind", name: "Winding up the ring", when: "Holding the logo, or the Today tab, and letting go.",
    path: "/today", legs: [{ at: "2027-02-08T10:24" }], bundle: student(),
    act: async ({ wait }) => { await wait(1000); holdRing(); await wait(1500); releaseRing(); },
  },
  {
    id: "lights", name: "Fairy lights", when: "December, and the first few days of January.",
    path: "/today", legs: [{ at: "2027-12-06T10:24" }], bundle: student(),
  },
  {
    id: "still", name: "Still English", when: "The third reload in a row, when nothing’s changed.",
    path: "/today", legs: [{ at: "2027-02-08T10:24" }], bundle: student(),
    act: async ({ wait }) => { await wait(1100); toast(remarkFor(3, "English")!, { lasts: 4200 }); },
  },
  {
    id: "all-done", name: "Everything done", when: "Ticking off the last task there is.",
    path: "/tasks", legs: [{ at: "2027-02-08T10:24" }], bundle: student({ tasks: TASKS.slice(0, 1) }),
    act: async ({ wait }) => { await wait(1100); press('.task input[type="checkbox"]'); },
  },
];

export const SCENES = [...SURPRISES, ...PETS, ...ANIMATIONS, ...EARLIER];
