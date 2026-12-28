import { expect, it } from "vitest";
import { calendarLanes } from "../src/ui/calendar/lanes";

it("packs chained overlaps, reuses free lanes, and restores full width at a shared boundary", () => {
  const a = { start: 540, duration: 60 }, b = { start: 570, duration: 90 };
  const c = { start: 600, duration: 20 }, next = { start: 660, duration: 30 };
  const plan = Object.freeze([c, b, next, a]);
  const lanes = calendarLanes(plan, 0, 1440);
  expect(lanes.get(a)).toEqual({ index: 0, count: 2 });
  expect(lanes.get(b)).toEqual({ index: 1, count: 2 });
  expect(lanes.get(c)).toEqual(lanes.get(a));
  expect(lanes.has(next)).toBe(false);
});

it("keeps simultaneous entries distinct and ignores collisions outside the visible range", () => {
  const plan = [60, 30, 15].map(duration => ({ start: 480, duration }));
  const lanes = calendarLanes(plan, 480, 540);
  expect([...lanes.values()]).toEqual([0, 1, 2].map(index => ({ index, count: 3 })));
  expect(calendarLanes(plan, 510, 540).size).toBe(0);
  expect(calendarLanes(plan, 0, 480).size).toBe(0);
});
