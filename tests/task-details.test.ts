import { taskIsPast } from "../src/ui/task-tooltip";
import { expect, it } from "vitest";
import { taskDetails } from "../src/domain/task-details";
it("includes the task, timing, status, and nested checklist/bullet details", () => {
  expect(taskDetails({ id: "1", name: "Plan [[Project]] #priority/high", start: 540, duration: 60, done: true,
    children: [{ line: 1, text: "Review", depth: 0, marker: "-", checked: false }, { line: 2, text: "Done", depth: 1, marker: "-", checked: true }, { line: 3, text: "Notes", depth: 0, marker: "-" }] }, "09:00–10:00"))
    .toBe("Plan [[Project]] #priority/high\n09:00–10:00\nCompleted\n☐ Review\n  ☑ Done\n• Notes");
});

it("fades finished time ranges and previous dates without fading future or untimed tasks", () => {
  const task = { id: "1", name: "Task", start: 540, duration: 60 };
  expect(taskIsPast(task, false, 599)).toBe(false); expect(taskIsPast(task, false, 600)).toBe(true);
  expect(taskIsPast(task, true, null)).toBe(true); expect(taskIsPast(task, false, null)).toBe(false);
  expect(taskIsPast({ ...task, allDay: true }, true, 900)).toBe(false);
});
