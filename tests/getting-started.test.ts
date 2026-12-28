import { expect, it, vi } from "vitest";
import { configuration } from "../src/core/config";
import { readAllEntries } from "../src/notes/note-store";
import { starterExample } from "../src/ui/getting-started";

vi.mock("obsidian", () => ({ Modal: class {}, Setting: class {} }));

it.each(["mixed", "checkbox", "bullet"])("creates a readable %s starter schedule", timedTaskFormat => {
  const data = configuration({ timedTaskFormat, dailyHeadingLevel: 3, noteHeading: "Schedule", clockFormat: "12h" });
  const sample = starterExample(data);
  expect(sample.startsWith("### Schedule\n")).toBe(true);
  expect(sample).toMatch(/AM/i);
  const entries = readAllEntries(sample, data.noteHeading);
  const timed = entries.filter(item => !item.allDay);
  expect(timed.map(item => !!item.plainBullet)).toEqual(
    timedTaskFormat === "mixed" ? [false, true] : [timedTaskFormat === "bullet"]);
  expect(entries.filter(item => item.allDay).map(item => item.name)).toEqual(["Book train tickets"]);
});
