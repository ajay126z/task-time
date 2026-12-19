import { freeSlotAt, nearestFreeStart } from "../src/domain/plan";
import { expect, it } from "vitest";
import { outsideHours, validHours, visibleHours, hourBoundedPlan } from "../src/domain/hours";
import { configuration } from "../src/core/config";
it("clips grey regions correctly for the full day and either circle half", () => {
  const hours = { startHour: 9, endHour: 17 };
  expect(outsideHours(hours)).toEqual([{ start: 0, duration: 540 }, { start: 1020, duration: 420 }]);
  expect(outsideHours(hours, 0, 720)).toEqual([{ start: 0, duration: 540 }]);
  expect(outsideHours(hours, 720, 1440)).toEqual([{ start: 1020, duration: 420 }]);
  expect(outsideHours({ startHour: 13, endHour: 17 }, 0, 720)).toEqual([{ start: 0, duration: 720 }]);
  expect(outsideHours({ startHour: 0, endHour: 24 })).toEqual([]);
});
it("persists valid hour settings and defaults invalid or missing ranges", () => {
  expect(configuration({ startHour: 6, endHour: 22 })).toMatchObject({ startHour: 6, endHour: 22 });
  for (const hours of [{ startHour: 17, endHour: 9 }, { startHour: 8, endHour: 8 }, { startHour: -1, endHour: 25 }, { startHour: 8.5, endHour: 17 }]) {
    expect(validHours(hours)).toBe(false);
    expect(configuration(hours)).toMatchObject({ startHour: 9, endHour: 17 });
  }
  expect(configuration(null)).toMatchObject({ startHour: 9, endHour: 17 });
});

it("uses saved hidden-hour bounds for free slots without changing task data", () => {
  const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
  expect(configuration(hours).hideOutsideHours).toBe(true);
  expect(configuration({ hideOutsideHours: "true" }).hideOutsideHours).toBe(false);
  expect(visibleHours(hours)).toEqual({ from: 540, to: 1020 });
  expect(visibleHours({ ...hours, hideOutsideHours: false })).toEqual({ from: 0, to: 1440 });
  const tasks = [{ id: "early", name: "Early", start: 480, duration: 30 }];
  const bounded = hourBoundedPlan(tasks, hours);
  expect(freeSlotAt(bounded, 500)).toBeNull();
  expect(freeSlotAt(bounded, 1010)).toEqual({ start: 1010, duration: 10 });
  expect(freeSlotAt(bounded, 1020)).toBeNull();
  expect(nearestFreeStart(bounded, 0, 30)).toBe(540);
  expect(tasks).toHaveLength(1);
});

it("preserves legacy hours and clips at exact minute boundaries", () => {
  expect(configuration({ startHour: 7, endHour: 24 })).toMatchObject({ startMinute: 0, endMinute: 0 });
  const hours = { startHour: 8, startMinute: 32, endHour: 17, endMinute: 5, hideOutsideHours: true };
  expect(visibleHours(configuration(hours))).toEqual({ from: 512, to: 1025 });
  expect(outsideHours(hours)).toEqual([{ start: 0, duration: 512 }, { start: 1025, duration: 415 }]);
  expect(visibleHours({ ...hours, endHour: 8, endMinute: 45 })).toEqual({ from: 512, to: 525 });
  expect(freeSlotAt(hourBoundedPlan([], hours), 512)?.start).toBe(512);
  expect(freeSlotAt(hourBoundedPlan([], hours), 1025)).toBeNull();
  for (const invalid of [{ endHour: 24 }, { startMinute: 60 }, { endMinute: -1 }, { endHour: 8, endMinute: 32 }]) {
    expect(validHours({ ...hours, ...invalid })).toBe(false);
  }
});
