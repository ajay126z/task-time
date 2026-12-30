import { expect, it } from "vitest";
import { activeDayHours, timeBlockHours, visibleHours } from "../src/domain/hours";
import { configuration } from "../src/core/config";
import { availableMinutes, bookedSlots, periodBlocks, periodSchedule, timeBlocks } from "../src/domain/time-blocks";

const task = (start: number, duration: number) => ({ id: String(start), name: "Task", start, duration });

it("defaults off with a ten-minute duration independent of the grid", () => {
  expect(configuration(null)).toMatchObject({ timeBlocksEnabled: false, blockDurations: { day: 10 }, gridInterval: 30 });
  expect(configuration({ timeBlocksEnabled: "true", blockDuration: 0, gridInterval: 15 }))
    .toMatchObject({ timeBlocksEnabled: false, blockDurations: { day: 10 }, gridInterval: 15 });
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
  const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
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
  expect(timeBlocks(plan, duration, 540, { startHour: 0, endHour: 24, hideOutsideHours: true })).toEqual(timeBlocks(plan, duration, 540));
});

it.each([10, 15, 30, 60] as const)("numbers %i-minute blocks only within the configured range", duration => {
  const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
  const total = 480 / duration;
  for (const minute of [null, 539, 1020, 1439]) {
    expect(timeBlocks([], duration, minute, hours)).toMatchObject({ current: null, total });
  }
  expect(timeBlocks([], duration, 540, hours).current).toBe(1);
  expect(timeBlocks([], duration, 540 + duration, hours).current).toBe(2);
  expect(timeBlocks([], duration, 1019, hours).current).toBe(total);
});

it("clamps elapsed planning minutes before opening and after closing across days", () => {
  const days = ["2026-12-09", "2026-12-10", "2026-12-11"];
  for (const [minute, elapsed] of [[0, 0], [540, 0], [541, 1], [780, 240], [1020, 480], [1439, 480]]) {
    const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
    expect(periodBlocks(days, days[1], minute, 10, () => [], hours))
      .toMatchObject({ minutes: 1440, elapsed: 480 + elapsed });
    expect(periodBlocks([days[1]], days[1], minute, 30, () => [], hours))
      .toMatchObject({ minutes: 480, elapsed });
  }
});

it("numbers blocks across the displayed period and leaves excluded hours and dates without a current block", () => {
  const days = Array.from({ length: 7 }, (_, i) => `2026-12-${10 + i}`);
  const summary = (today: string, minute: number) => periodBlocks(days, today, minute, 60, () => []);
  expect(summary(days[0], 0)).toMatchObject({ current: 1, total: 168 });
  expect(summary(days[3], 13 * 60)).toMatchObject({ current: 86, total: 168 });
  expect(summary(days[6], 1439)).toMatchObject({ current: 168, total: 168 });
  expect(summary("2026-12-09", 720).current).toBeNull();
  expect(periodBlocks([days[0], days[2]], days[1], 720, 60, () => [])).toMatchObject({ current: null, total: 48 });
  const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
  for (const minute of [539, 1020]) {
    expect(periodBlocks(days, days[3], minute, 60, () => [], hours)).toMatchObject({ current: null, total: 56 });
  }
});

it.each([false, true])("counts 48 working blocks regardless of calendar cropping (%s)", hideOutsideHours => {
  const data = configuration({ timeBlocksEnabled: true, dayHoursEnabled: true, startHour: 9, endHour: 17,
    hideOutsideHours, timeBlockCalculationRange: "day-hours" });
  const hours = timeBlockHours(data, "day");
  const plan = [task(420, 120), task(1020, 60), task(990, 60)];
  expect(timeBlocks(plan, 10, 780, hours)).toEqual({ duration: 10, total: 48, current: 25, remaining: 24, available: 21 });
  expect(timeBlocks(plan, 10, 480, hours)).toMatchObject({ current: null, remaining: 48, available: 45 });
  expect(timeBlocks(plan, 10, 1020, hours)).toMatchObject({ current: null, remaining: 0, available: 0 });
  expect(visibleHours(activeDayHours(data))).toEqual(hideOutsideHours ? { from: 540, to: 1020 } : { from: 0, to: 1440 });
  data.dayHoursEnabled = false;
  expect(timeBlocks([], 10, 780, timeBlockHours(data, "day")).total).toBe(144);
  data.dayHoursEnabled = true;
  expect(timeBlocks([], 10, 780, timeBlockHours(data, "day")).total).toBe(48);
});

it("anchors numbering and weights only the final partial slot inside day hours", () => {
  const hours = { startHour: 8, startMinute: 30, endHour: 17, hideOutsideHours: true };
  const count = (minute: number | null) => timeBlocks([], 60, minute, hours);
  expect(count(null)).toMatchObject({ total: 8.5, remaining: 8.5, current: null });
  expect(count(510)).toMatchObject({ current: 1, remaining: 8.5 });
  expect(count(569).current).toBe(1);
  expect(count(570).current).toBe(2);
  expect(count(750)).toMatchObject({ current: 5, remaining: 4.5, available: 4.5 });
  expect(count(990)).toMatchObject({ current: 9, remaining: 0.5 });
  expect(count(1020)).toMatchObject({ current: null, remaining: 0 });
  const plan = [task(480, 30), task(570, 10), task(1000, 30), task(1010, 30), task(1020, 10)];
  expect(timeBlocks(plan, 60, null, hours).available).toBe(7);
  expect(timeBlocks([task(1020, 60)], 60, 990, hours).available).toBe(0.5);
  expect(timeBlocks([], 10, null, hours).total).toBe(51);
  expect(timeBlocks([], 60, null, { ...hours, endHour: 8, endMinute: 45 }).available).toBe(0.25);
});

it("counts separate partial slots each day and sums minutes before formatting", () => {
  const days = Array.from({ length: 23 }, (_, i) => "2027-01-" + String(i + 1).padStart(2, "0"));
  const hours = { startHour: 8, startMinute: 30, endHour: 17, hideOutsideHours: true };
  expect(periodBlocks(days.slice(0, 5), days[1], 510, 60, () => [], hours))
    .toMatchObject({ slots: 45, total: 42.5, current: 10, elapsed: 510, remaining: 34 });
  expect(periodBlocks(days, days[22], 990, 60, () => [], hours))
    .toMatchObject({ slots: 207, total: 195.5, current: 207, remaining: 0.5 });
  expect(periodBlocks(days, days[0], 0, 60, () => [], { ...hours, endMinute: 7 }))
    .toMatchObject({ total: 517 * 23 / 60, available: 517 * 23 / 60 });
});

it("counts clipped and overlapping bookings once and excludes events from completion", () => {
  const hours = { startHour: 8, startMinute: 30, endHour: 17, endMinute: 0, hideOutsideHours: true };
  const plan = [
    { ...task(525, 30), plainBullet: true }, { ...task(480, 60), done: true },
    task(1010, 30), task(1020, 20), { ...task(600, 40), allDay: true },
  ];
  expect(periodSchedule([plan, [task(575, 15)]], 60, hours)).toEqual({
    scheduledMinutes: 70, scheduledBlocks: 2.5, tasks: 3, completed: 1,
  });
  expect(plan[0].start).toBe(525);
});

it("visualizes touched blocks once, from the exact start through a partial last slot", () => {
  const plan = [task(480, 30), task(500, 15), task(510, 15), task(629, 60), task(640, 30),
    { ...task(570, 60), allDay: true }];
  expect([...bookedSlots(plan, 60, 510, 640)]).toEqual([1, 1, 1]);
  expect([...bookedSlots([task(510, 60), task(630, 10)], 60, 510, 640)]).toEqual([1, 0, 1]);
  expect(bookedSlots(plan, 60, 700, 640)).toHaveLength(0);
});

it("counts short final slots across inactive hours and excluded dates", () => {
  const hours = { startHour: 8, startMinute: 30, endHour: 17, hideOutsideHours: true };
  const days = ["2026-12-11", "2026-12-14"];
  const count = (today: string, now: number) => periodBlocks(days, today, now, 60, () => [], hours);
  expect(count(days[0], 509)).toMatchObject({ completedSlots: 0, current: null, slots: 18, total: 17 });
  expect(count(days[0], 1019)).toMatchObject({ completedSlots: 8, current: 9 });
  expect(count(days[0], 1020)).toMatchObject({ completedSlots: 9, current: null });
  expect(count("2026-12-12", 600)).toMatchObject({ completedSlots: 9, current: null });
  expect(count(days[1], 510)).toMatchObject({ completedSlots: 9, current: 10 });
  expect(count("2026-12-15", 0)).toMatchObject({ completedSlots: 18, current: null });
});

it("clips future bookings to the window and ignores all-day entries and elapsed minutes", () => {
  const hours = { startHour: 9, endHour: 17, hideOutsideHours: true };
  const plans = new Map([
    ["2026-12-07", [task(990, 60), task(900, 30)]],
    ["2026-12-08", [task(530, 20), { ...task(0, 1440), allDay: true }]],
  ]);
  expect(availableMinutes(plans, "2026-12-06", 0, hours)).toBe(890);
  expect(availableMinutes(plans, "2026-12-07", 980, hours)).toBe(480);
  expect(availableMinutes(plans, "2026-12-07", 1260, hours)).toBe(470);
  expect(availableMinutes(plans, "2026-12-09", 0, hours)).toBe(0);
});
