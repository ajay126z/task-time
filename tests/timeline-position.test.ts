import { expect, it } from "vitest";
import { timelineScrollFor } from "../src/ui/calendar/timeline-position";
it("keeps now visible with more space for upcoming tasks across sidebar widths", () => {
  expect(timelineScrollFor(900, 300)).toBe(800);
  expect(timelineScrollFor(900, 600)).toBe(700);
  expect(timelineScrollFor(30, 300)).toBe(0);
  expect(timelineScrollFor(1430, 300)).toBe(1140);
  expect(timelineScrollFor(900, 1600)).toBe(0);
});
