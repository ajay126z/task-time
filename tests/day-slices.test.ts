import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { DEFAULT_SLICES, daySlices, parseSlices } from "../src/domain/day-slices";
import { timeBlocks } from "../src/domain/time-blocks";

it("validates slice schedules before loading them", () => {
  for (const invalid of [null, "", "00:00", "07:00 Work", "00:00 Rest\n24:00 End", "00:00 A\n08:00 B\n07:00 C", "00:00 A\n00:00 B"]) {
    expect(parseSlices(invalid)).toBeNull();
    expect(configuration({ daySliceSchedule: invalid }).daySliceSchedule).toBe(DEFAULT_SLICES);
  }
  expect(configuration(null).daySlicesEnabled).toBe(false);
  expect(parseSlices("00:00 Rest\r\n07:15 Deep work")?.[1]).toEqual({ start: 435, name: "Deep work" });
});

it.each([10, 15, 30, 60] as const)("partitions every %i-minute block exactly once", duration => {
  const plan = [410, 415, 604, 1390].map(start => ({ id: String(start), name: "Task", start, duration: 50 }));
  for (const minute of [null, 0, 418, 420, 421, 1439]) {
    const whole = timeBlocks(plan, duration, minute);
    const rows = daySlices("00:00 Rest\n07:01 Breakfast\n07:03 Work\n22:00 Evening", plan, duration, minute);
    for (const key of ["total", "remaining", "available"] as const) {
      expect(rows.reduce((sum, row) => sum + row[key], 0)).toBe(whole[key]);
    }
  }
  expect(daySlices(DEFAULT_SLICES, [], duration, 420)[1]).toMatchObject({ first: 420 / duration + 1, last: 600 / duration });
});

it("clips and renumbers slices inside the planning day", () => {
  const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
  const plan = [{ id: "1", name: "Call", start: 990, duration: 60 }];
  const rows = daySlices(DEFAULT_SLICES, plan, 10, 545, hours);
  expect(rows.map(row => row.remaining)).toEqual([5, 18, 18, 6]);
  expect(rows[0]).toMatchObject({ start: 540, first: 1, last: 6, current: 1 });
  expect(rows[3]).toMatchObject({ end: 1020, first: 43, last: 48, available: 3 });
  expect(rows.reduce((sum, row) => sum + row.available, 0)).toBe(timeBlocks(plan, 10, 545, hours).available);
});

it("assigns a crossing slot to its starting slice and clips only at day end", () => {
  const hours = { startHour: 8, startMinute: 30, endHour: 17, hideOutsideHours: true };
  const rows = daySlices("00:00 Early\n09:00 Work\n16:30 Late", [{ id: "1", name: "Call", start: 545, duration: 10 }], 60, null, hours);
  expect(rows[0]).toMatchObject({ first: 1, last: 1, total: 1, available: 0 });
  expect(rows[1]).toMatchObject({ first: 2, last: 8, total: 7, available: 7 });
  expect(rows[2]).toMatchObject({ first: 9, last: 9, total: 0.5, remaining: 0.5, available: 0.5 });
});
