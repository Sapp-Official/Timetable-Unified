"use client";

import { useRef } from "react";
import type { Task } from "@/lib/api/contract";
import { useBundle } from "@/lib/client/app";
import { tellPet } from "../pet/ears";
import { Checkbox } from "../ui/Choices";
import { cx } from "../ui/cx";
import { throwDots } from "./throw-dots";

/** Ticks a task off. Doing it throws off a few dots in the subject's colour. */
export const TaskTick = ({ task, onChange, className }: { task: Task; onChange: (done: boolean) => void; className?: string }) => {
  const { timetable } = useBundle();
  const at = useRef<HTMLSpanElement>(null);
  const colour = timetable?.subjects.find((s) => s.id === task.subjectId)?.colour;
  return (
    <span ref={at} className={cx("inline-grid shrink-0", className)}>
      <Checkbox
        round checked={Boolean(task.doneAt)} label={`Done: ${task.title}`}
        onChange={(done) => {
          if (done && at.current) throwDots(at.current, colour);
          if (done) tellPet("done");
          onChange(done);
        }}
      />
    </span>
  );
};
