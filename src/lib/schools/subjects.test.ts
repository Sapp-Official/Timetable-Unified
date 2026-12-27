import { describe, expect, it } from "vitest";
import { subjectId } from "@/server/import/names";
import { timetableSchema, type Lesson, type Subject, type Timetable } from "@/lib/timetable/types";
import { sghsSubjects } from "./sghs-subjects";
import { looksLikeCode, neatName, recognise } from "./subjects";
import { tidyTimetable } from "./tidy";

const neat = (printed: string, year = 9) => neatName(printed, sghsSubjects, year).name;

describe("neat names", () => {
  it.each([
    ["English Yr9", "English"],
    ["MATHS YR9", "Mathematics"],
    ["Design and Technology (200h) Yr9", "Design & Technology"],
    ["Design & Tech Yr9", "Design & Technology"],
    ["Textiles (200h) Yr9", "Textiles Technology"],
    ["Computer Tech (100h) Yr9", "Computing Technology"],
    ["Photographic and Digital Media (100h) Yr9", "Photography & Digital Media"],
    ["Physical Activity & Sports Studies (200h) Yr9", "PASS"],
    ["Food Tech", "Food Technology"],
    ["Mathernatics Yr9", "Mathematics"],
    ["Personal Development, Health & Physical Education", "PDHPE"],
  ])("%s is %s", (printed, name) => expect(neat(printed)).toBe(name));

  it("leaves alone what it doesn't know, and what only looks close", () => {
    expect(neat("Robotics Club Yr9")).toBe("Robotics Club");
    expect(neat("Wood Technology (200h) Yr9")).toBe("Wood Technology");
    expect(neat("Dance Yr9")).toBe("Dance");
    expect(neat("Mathematics Extension 1", 12)).toBe("Mathematics Extension 1");
    expect(recognise("", sghsSubjects, 9)).toBeNull();
    expect(recognise("and the", sghsSubjects, 9)).toBeNull();
  });

  it("tells the HSC courses apart", () => {
    expect(neat("Maths Ext 1 Yr11", 11)).toBe("Mathematics Extension 1");
    expect(neat("Mathematics Extension 2 Yr12", 12)).toBe("Mathematics Extension 2");
    expect(neat("English (Advanced) Yr11", 11)).toBe("English Advanced");
    expect(neat("Textiles and Design Yr12", 12)).toBe("Textiles & Design");
    expect(neat("Textiles and Design (200h) Yr9", 9)).toBe("Textiles Technology");
    expect(neat("Latin Continuers Yr11", 11)).toBe("Latin");
    expect(neat("Music 2 Yr11", 11)).toBe("Music 2");
    expect(neat("Scripture Yr9")).toBe("SRE");
  });

  it.each([
    ["Ma 3", "Mathematics"], ["9MA3", "Mathematics"], ["9 Mat 3 Yr9", "Mathematics"], ["MA3", "Mathematics"], ["En 2b", "English"], ["Sc 1", "Science"], ["Geo 4", "Geography"], ["PE 2", "PDHPE"],
    ["D&T 1", "Design & Technology"], ["DT 1", "Design & Technology"], ["Tex 1", "Textiles Technology"], ["VA 2", "Visual Arts"], ["Jap 1", "Japanese"], ["HSIE 3", "Geography"], ["Science 4", "Science"], ["Music 1", "Music"],
    // The year, the hours and the class, which is how the portal prints them on some screens.
    ["9dt200.1", "Design & Technology"], ["9va200.1", "Visual Arts"], ["9hv.2", "Hive"], ["9te200.1", "Textiles Technology"], ["9ft100.2", "Food Technology"], ["9ja200.1", "Japanese"], ["9pa200.1", "PASS"], ["9DT200", "Design & Technology"],
    ["9ma.3", "Mathematics"], ["09en.2", "English"], ["9dt 200h 1", "Design & Technology"], ["Hive", "Hive"], ["HV 4", "Hive"],
  ])("a class code: %s is %s", (code, name) => expect(neat(code)).toBe(name));

  it("reads the hours in a class code", () => {
    expect(neat("10hi200.1", 10)).toBe("Elective History");
    expect(neatName("10hi100.1", sghsSubjects, 10)).toEqual({ name: "Elective History", unsure: true });
    expect(neat("10hi.3", 10)).toBe("History");
    expect(neat("9hi200.1", 9)).toBe("History");
    expect(neat("11bi.2", 11)).toBe("Biology");
    expect(neat("9co200.1")).toBe("9co200.1"); // commerce or computing
    expect(["9co200.1", "9xq200.4", "9hv.2"].map(looksLikeCode)).toEqual([true, true, true]);
    expect(["Studio 101", "Robotics 200", "Mathematics Extension 1"].map(looksLikeCode)).toEqual([false, false, false]);
  });

  it("never guesses between two subjects with the same code", () => {
    expect(neat("Com 1")).toBe("Com 1"); // commerce or computing
    expect(neat("Ch 1", 11)).toBe("Ch 1"); // Chinese or chemistry
    expect(neat("Ch 1", 9)).toBe("Chinese");
    expect(neat("Ph 1", 9)).toBe("Photography & Digital Media");
    expect(neat("Ph 1", 11)).toBe("Physics");
    expect(neat("Ma 3", 11)).toBe("Ma 3"); // advanced or extension
    expect(neat("Xq 4")).toBe("Xq 4");
    expect(neat("Robotics 2")).toBe("Robotics 2");
    expect(looksLikeCode("Com 1")).toBe(true);
    expect(looksLikeCode("Robotics 2")).toBe(false);
    expect(looksLikeCode("Maths")).toBe(false);
  });

  it("knows which subject HSIE is in each year", () => {
    expect(neat("HSIE Yr9", 9)).toBe("Geography");
    expect(neat("HSIE Yr10", 10)).toBe("History");
    expect(neat("HSIE - History Yr9", 9)).toBe("History");
    expect(neat("HSIE", 8)).toBe("HSIE");
  });

  it("tells an elective from the compulsory course, only in the year there are both", () => {
    expect(neat("History Yr10", 10)).toBe("History");
    expect(neat("History (200h) Yr10", 10)).toBe("Elective History");
    expect(neat("History Elective Yr10", 10)).toBe("Elective History");
    expect(neatName("History (100h) Yr10", sghsSubjects, 10)).toEqual({ name: "Elective History", unsure: true });
    expect(neat("History (200h) Yr9", 9)).toBe("History");
    expect(neat("Geography (200h) Yr9", 9)).toBe("Elective Geography");
  });

  it("keeps the ids students already have, and gives every subject its own", () => {
    const ids = sghsSubjects.map(({ name }) => subjectId(name));
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["english", "mathematics", "design-technology", "textiles-technology", "pdhpe", "visual-arts"]));
    for (const { name, also = [], everyone = [], chosen = [] } of sghsSubjects) {
      for (const year of [...everyone, ...chosen]) for (const other of [name, ...also]) expect(recognise(other, sghsSubjects, year)?.name, `${other}, Year ${year}`).toBe(name);
    }
  });
});

describe("timetables saved with class codes in them", () => {
  const subject = (id: string, name: string, colour = 0): Subject => ({ id, name, short: name.slice(0, 5), colour });
  const lesson = (week: "A" | "B", weekday: number, id: string): Lesson => ({ week, weekday, slotId: "1", subjectId: id, teacher: null, room: "204" });
  const saved = (subjects: Subject[], lessons: Lesson[]): Timetable => ({ yearGroup: 9, schoolYear: 2027, subjects, lessons });

  it("are put right, and join up with the same subject from the other week", () => {
    const before = saved([subject("ma-3", "Ma 3"), subject("mathematics", "Maths with friends", 5), subject("sc-1", "Sc 1", 6)], [lesson("A", 1, "ma-3"), lesson("B", 1, "mathematics"), lesson("A", 2, "sc-1")]);
    const after = tidyTimetable(before, sghsSubjects)!;
    expect(after.timetable.subjects).toEqual([subject("mathematics", "Maths with friends", 5), { id: "science", name: "Science", short: "SCI", colour: 6 }]);
    expect(after.timetable.lessons.map((l) => l.subjectId)).toEqual(["mathematics", "mathematics", "science"]);
    expect([...after.moved]).toEqual([["ma-3", "mathematics"], ["sc-1", "science"]]);
    expect(timetableSchema.safeParse(after.timetable).success).toBe(true);
    expect(tidyTimetable(after.timetable, sghsSubjects)).toBeNull();
  });
  it("are put right when they have the hours in them, and Hive goes back to being Hive", () => {
    const before = saved([subject("9dt200-1", "9dt200.1", 9), subject("9hv-2", "9hv.2", 7), subject("9va200-1", "9va200.1", 11), subject("english", "English", 1)], [lesson("B", 3, "9dt200-1"), { ...lesson("B", 3, "9hv-2"), slotId: "HR", room: "219" }, lesson("B", 4, "9va200-1")]);
    const after = tidyTimetable(before, sghsSubjects)!;
    expect(after.timetable.subjects.map(({ id, name, short, colour }) => [id, name, short, colour])).toEqual([["english", "English", "Engli", 1], ["design-technology", "Design & Technology", "D&T", 9], ["hive", "Hive", "HIVE", 7], ["visual-arts", "Visual Arts", "ART", 11]]);
    expect(after.timetable.lessons.map((l) => l.subjectId)).toEqual(["design-technology", "hive", "visual-arts"]);
    expect(tidyTimetable(after.timetable, sghsSubjects)).toBeNull();
  });
  it("only calls it an elective if they have the compulsory one as well", () => {
    const names = (...list: string[]) => tidyTimetable({ ...saved(list.map((n, i) => subject(`s${i}`, n)), []), yearGroup: 10 }, sghsSubjects)!.timetable.subjects.map((s) => s.name).sort();
    expect(names("10hi100.1")).toEqual(["History"]);
    expect(names("10hi100.1", "10hi.3")).toEqual(["Elective History", "History"]);
  });
  it("are left alone when the name could be the student's own, or isn't known", () => {
    expect(tidyTimetable(saved([subject("maths", "Maths"), subject("com-1", "Com 1"), subject("x", "Robotics 2")], []), sghsSubjects)).toBeNull();
  });
});
