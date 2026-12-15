import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { periodBlocks, timeBlocks } from "../src/domain/time-blocks";

const task = (start: number, duration: number) => ({ id: String(start), name: "Task", start, duration });

it("defaults off with a ten-minute duration independent of the grid", () => {
  expect(configuration(null)).toMatchObject({ timeBlocksEnabled: false, blockDuration: 10, gridInterval: 30 });
  expect(configuration({ timeBlocksEnabled: "true", blockDuration: 0, gridInterval: 15 }))
    .toMatchObject({ timeBlocksEnabled: false, blockDuration: 10, gridInterval: 15 });
});

it.each([10, 15, 30, 60] as const)("numbers %i-minute blocks from midnight", duration => {
  const total = 1440 / duration;
  expect(timeBlocks([], duration, 0)).toEqual({ duration, total, current: 1, remaining: total, available: total });
  expect(timeBlocks([], duration, duration)).toMatchObject({ current: 2, remaining: total - 1 });
  expect(timeBlocks([], duration, 1439)).toMatchObject({ current: total, remaining: 0, available: 0 });
  expect(timeBlocks([], duration, 1440)).toMatchObject({ current: null, remaining: 0, available: 0 });
});

it("counts only whole free blocks from now, including an exact boundary", () => {
  const plan = [task(900, 360)];
  expect(timeBlocks(plan, 10, 840)).toMatchObject({ current: 85, remaining: 60, available: 24 });
  expect(timeBlocks(plan, 10, 841)).toMatchObject({ current: 85, remaining: 59, available: 23 });
});

it("handles partial blocks, unsorted overlaps, all-day tasks, and elapsed time without mutating notes", () => {
  const plan = [task(620, 15), task(599, 23), task(0, 120), { ...task(0, 1440), allDay: true }];
  const before = JSON.stringify(plan);
  expect(timeBlocks(plan, 10, 600)).toMatchObject({ remaining: 84, available: 80 });
  expect(JSON.stringify(plan)).toBe(before);
});

it("keeps completed timed entries reserved and excludes out-of-day minutes", () => {
  const plan = [{ ...task(0, 30), done: true }, task(1425, 45), task(1500, 30)];
  expect(timeBlocks(plan, 30, null)).toMatchObject({ current: null, remaining: 48, available: 46 });
  expect(timeBlocks([task(0, 1440)], 15, 0).available).toBe(0);
});

it("measures elapsed minutes across visible dates and skips past plans", () => {
  const days = ["2026-12-11", "2026-12-14", "2026-12-15"];
  const read: string[] = [];
  const summary = periodBlocks(days, days[1], 721, 30, day => {
    read.push(day);
    return [task(780, 60), task(790, 15)];
  });
  expect(read).toEqual(days.slice(1));
  expect(summary).toMatchObject({ minutes: 4320, elapsed: 2161, remaining: 71, available: 67 });
  expect(summary.rows.map(row => row.current)).toEqual([25, null]);
  expect(periodBlocks(days, "2026-12-12", 900, 60, () => []))
    .toMatchObject({ elapsed: 1440, remaining: 48, available: 48 });
  expect(periodBlocks(days, "2026-12-16", 0, 10, () => []))
    .toMatchObject({ elapsed: 4320, rows: [], remaining: 0, available: 0 });
});

it.each([10, 15, 30, 60] as const)("bounds whole %i-minute blocks to day hours and clips crossing tasks", duration => {
  const hours = { startHour: 9, endHour: 17 };
  const plan = [task(480, 60), task(530, 15), task(1015, 30), task(1020, 60)];
  const capacity = 480 / duration;
  for (const minute of [null, 0, 539, 540]) {
    expect(timeBlocks(plan, duration, minute, hours)).toMatchObject({ remaining: capacity, available: capacity - 2 });
  }
  expect(timeBlocks(plan, duration, 541, hours)).toMatchObject({ remaining: capacity - 1, available: capacity - 2 });
  expect(timeBlocks(plan, duration, 1020 - duration, hours)).toMatchObject({ remaining: 1, available: 0 });
  for (const minute of [1019, 1020, 1100]) {
    expect(timeBlocks(plan, duration, minute, hours)).toMatchObject({ remaining: 0, available: 0 });
  }
  expect(timeBlocks(plan, duration, 540, { startHour: 0, endHour: 24 })).toEqual(timeBlocks(plan, duration, 540));
});
