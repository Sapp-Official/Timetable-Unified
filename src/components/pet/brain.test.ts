import { describe, expect, it } from "vitest";
import { todayView } from "@/lib/client/day";
import { sghs } from "@/lib/schools/sghs";
import { sampleTimetable } from "@/lib/timetable/fixtures";
import { toMinutes } from "@/lib/timetable/time";
import { doingNow, homeFor, pickTrick, studyFor, type Trick } from "./brain";

const at = (text: string) => {
  const [date, clock] = text.split(" ");
  return doingNow(todayView({ context: { school: sghs.defaults, timetable: sampleTimetable(Number(date.slice(0, 4))), yearGroup: 9 }, now: { date, minutes: toMinutes(clock) } }));
};

describe("what the pet does", () => {
  it("keeps the same hours as a school day", () => {
    // Monday of a week A.
    const day = ["05:50", "07:00", "08:20", "09:20", "09:54", "09:57", "10:20", "11:05", "13:30", "13:50", "14:10", "15:21", "16:30", "19:30", "22:00"].map((t) => at(`2027-02-08 ${t}`).id);
    expect(day).toEqual(["asleep", "waking", "ready", "studying", "nearly", "moving", "studying", "eating", "eating", "eating", "hive", "party", "playing", "evening", "asleep"]);
  });
  it("does what the class is doing", () => {
    expect(at("2027-02-08 09:20")).toMatchObject({ prop: "flask", hat: "glasses", says: "mixing something" }); // Science
    expect(at("2027-02-09 10:20")).toMatchObject({ prop: "brush", hat: "beret" }); // Visual Arts
    const props = (names: string[]) => names.map((n) => studyFor(n).prop);
    expect(props(["Mathematics Extension 1", "English Advanced", "PDHPE", "Textiles Technology", "Design & Technology", "Computing Technology", "Food Technology", "Modern History", "Geography"])).toEqual(["pencil", "book", "ball", "yarn", "blocks", "laptop", "bowl", "scroll", "globe"]);
    expect(studyFor("Japanese Continuers").speech).toBe("やあ");
    expect(studyFor("Something new").says).toBe("taking notes");
  });
  it("knows every subject the school runs", () => {
    const plain = sghs.subjects!.filter((s) => studyFor(s.name).says === "taking notes").map((s) => s.name);
    expect(plain).toEqual(["Hive"]); // which isn't a class: it has honey instead
  });
  it("has something different at each break", () => {
    expect(["11:05", "13:30", "13:50"].map((t) => at(`2027-02-08 ${t}`).prop)).toEqual(["apple", "sandwich", "juice"]);
  });
  it("sleeps in at a weekend, and dresses for the time of year", () => {
    expect([at("2027-02-13 07:30").id, at("2027-02-13 10:00").id]).toEqual(["asleep", "lazing"]);
    expect(at("2027-01-12 13:00")).toMatchObject({ id: "holiday", hat: "sunglasses", prop: "iceblock" });
    expect(at("2027-07-08 13:00")).toMatchObject({ id: "holiday", hat: "beanie" });
    expect(at("2027-12-06 13:30").hat).toBe("santa");
    expect(at("2026-12-28 13:00").hat).toBe("sunglasses");
  });
  it("marks the start and the end of a term", () => {
    expect(at("2027-02-03 08:30").says).toBe("ready for the first day back");
    expect(at("2027-04-09 14:40").hat).toBe("party");
    expect(at("2027-04-09 15:21")).toMatchObject({ id: "party", says: "celebrating the end of term" });
  });
  it("is quiet in class", () => {
    const { tricks, every } = at("2027-02-08 09:20");
    expect(every[0]).toBeGreaterThanOrEqual(15);
    for (const loud of ["dance", "lap", "cartwheel", "handstand", "sing", "flip"] as Trick[]) expect(tricks).not.toContain(loud);
  });

  it("doesn't do the same thing twice in a row", () => {
    const tricks: Trick[] = ["hop", "wave", "roll"];
    for (let i = 0; i < 40; i++) expect(pickTrick(tricks, ["hop", "wave"])).toBe("roll");
    expect(pickTrick(["hop"], ["hop"])).toBe("hop");
    expect(pickTrick([], [])).toBeNull();
  });
  it("stays on the top of the ring, out of the way of the time", () => {
    expect([homeFor(36), homeFor(324), homeFor(null)]).toEqual([-25, 25, 25]);
    expect([homeFor(180, 25), homeFor(180, -25)]).toEqual([25, -25]); // no need to move
    for (let knob = 0; knob < 360; knob += 3) {
      const apart = Math.abs(((homeFor(knob) - knob + 540) % 360) - 180);
      expect(apart, String(knob)).toBeGreaterThan(20);
    }
  });
});
