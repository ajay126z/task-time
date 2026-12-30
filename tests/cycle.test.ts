import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { cyclePeriod, cycleStats, shiftCycle, weekBreakdown } from "../src/domain/cycle";

it("anchors 12 weeks on the configured week start across DST and dates before the anchor", () => {
  const data = configuration({ cycleAnchor: "2026-03-11", weekStartsOn: 0 });
  const period = cyclePeriod("2026-03-12", data);
  expect(period.days).toHaveLength(84);
  expect(period).toMatchObject({ start: "2026-03-08", end: "2026-05-30", weeks: 12, offset: 0 });
  expect(cyclePeriod("2026-03-07", data).end).toBe("2026-03-07");
  expect(shiftCycle(period.end, data, 1)).toBe("2026-05-31");
  expect(shiftCycle(period.start, data, -1)).toBe("2025-12-14");
});

it("clips quarter boundaries and handles leap years and year rollover", () => {
  const data = configuration({ cyclePeriod: "quarter", weekStartsOn: 1 });
  expect(cyclePeriod("2028-02-29", data)).toMatchObject({ start: "2028-01-01", end: "2028-03-31", offset: 5, weeks: 14 });
  expect(cyclePeriod("2028-02-29", data).days).toHaveLength(91);
  expect(cyclePeriod("2027-01-01", data).days).toHaveLength(90);
  expect(shiftCycle("2027-12-31", data, 1)).toBe("2028-01-01");
  expect(shiftCycle("2028-01-02", data, -1)).toBe("2027-10-01");
});

it("counts included dates, separates elapsed gaps and reserves partial slots", () => {
  const data = configuration({ dayHoursEnabled: true, startHour: 8, startMinute: 30, endHour: 17,
    cycleRange: "day-hours", weekendDays: [5, 6], activityColorsEnabled: true,
    activityColors: [{ tag: "#work", color: "#123456" }, { tag: "#home", color: "#654321" }] });
  const days = ["2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"];
  const stats = cycleStats(days, data, days[3], 600, () => [
    { id: "1", name: "#work", start: 480, duration: 120 },
    { id: "2", name: "#home", plainBullet: true, start: 570, duration: 60 },
  ]);
  expect(stats.capacity).toBe(1020);
  expect(stats.scheduled).toBe(240);
  expect(stats.unplanned).toBe(780);
  expect(stats.futureFree).toBe(390);
  expect(stats.blocks.total).toBe(17);
  expect(stats.blocks.available).toBe(6.5);
  expect(stats.allocation.map(a => a.minutes)).toEqual([180, 60]);
  expect(stats.rows.get(days[1])?.included).toBe(false);
});

it("supports full-day and calendar visibility calculations over a 12-week period", () => {
  const data = configuration({ dayHoursEnabled: true, hideOutsideHours: true, cycleAnchor: "2026-12-07" });
  const days = cyclePeriod(data.cycleAnchor, data).days;
  const stats = () => cycleStats(days, data, "2026-01-01", 0, () => []);
  expect(stats().blocks.total).toBe(480);
  data.cycleRange = "full-day";
  data.excludeCycleWeekends = false;
  expect(stats().blocks.total).toBe(2016);
});

it.each([1, 2, 4, 6, 8, 13, 26, 52])("uses %i whole weeks for navigation and capacity", cycleWeeks => {
  const data = configuration({ cycleWeeks, cycleAnchor: "2026-12-09", weekStartsOn: 1,
    dayHoursEnabled: true, cycleRange: "day-hours" });
  const period = cyclePeriod("2026-12-10", data);
  expect(period.start).toBe("2026-12-07");
  expect(period.days).toHaveLength(cycleWeeks * 7);
  expect(period.weeks).toBe(cycleWeeks);
  expect(period.label).toBe(cycleWeeks + "w");
  const next = shiftCycle(period.end, data, 1);
  expect(shiftCycle(next, data, -1)).toBe(period.start);
  expect(cyclePeriod("2026-12-06", data).end).toBe("2026-12-06");
  expect(cycleStats(period.days, data, "2026-12-01", 0, () => []).blocks.total).toBe(cycleWeeks * 40);
  data.cyclePeriod = "quarter";
  expect(cyclePeriod(period.start, data).days).toHaveLength(92);
});

it("defaults missing and invalid week counts to 12", () => {
  for (const cycleWeeks of [undefined, 0, -1, 3.5, "six", 53, Infinity]) {
    expect(configuration({ cycleWeeks }).cycleWeeks).toBe(12);
  }
});

it("compares only complete weeks and counts availability from now within day hours", () => {
  const data = configuration({ cycleWeeks: 3, cycleAnchor: "2026-12-07", dayHoursEnabled: true,
    cycleRange: "day-hours", startHour: 9, endHour: 17, excludeCycleWeekends: true });
  const days = cyclePeriod(data.cycleAnchor, data).days;
  const a = days.slice(0, 7), b = days.slice(7, 14), c = days.slice(14);
  const stats = cycleStats(days, data, b[0], 600, day => day === b[0] || day === b[6] || day === c[0]
    ? [{ id: day, name: "Work", start: 540, duration: day === c[0] ? 90 : 120 }] : []);
  expect(weekBreakdown(stats, a, [])).toMatchObject({ available: 0, scheduled: 0, change: undefined });
  expect(weekBreakdown(stats, b, a)).toMatchObject({ available: 2280, scheduled: 120, change: "new" });
  expect(weekBreakdown(stats, c, b)).toMatchObject({ available: 2310, scheduled: 90, change: -25 });
  expect(weekBreakdown(stats, c.slice(0, 3), b).change).toBeUndefined();
  expect(weekBreakdown(stats, c, b.slice(2)).change).toBeUndefined();
});

it("includes every day and partial week of a calendar year independently of anchored weeks", () => {
  const data = configuration({ cyclePeriod: "year", cycleWeeks: 52, weekStartsOn: 0 });
  const leap = cyclePeriod("2028-02-29", data);
  expect(leap).toMatchObject({ start: "2028-01-01", end: "2028-12-31", label: "2028", offset: 6, weeks: 54 });
  expect(leap.days).toHaveLength(366);
  expect(shiftCycle(leap.end, data, 1)).toBe("2029-01-01");
  expect(shiftCycle(leap.start, data, -1)).toBe("2027-01-01");
  expect(cyclePeriod("2027-01-01", data).days).toHaveLength(365);
});

it("uses exact calendar months across leap days, partial weeks and year boundaries", () => {
  const data = configuration({ cyclePeriod: "month", cycleWeeks: 4, weekStartsOn: 1 });
  expect(cyclePeriod("2028-02-12", data)).toMatchObject({ start: "2028-02-01", end: "2028-02-29", offset: 1, weeks: 5 });
  expect(cyclePeriod("2027-02-14", data).days).toHaveLength(28);
  expect(cyclePeriod("2026-11-01", data).weeks).toBe(6);
  expect(shiftCycle("2027-01-31", data, -1)).toBe("2026-12-01");
  expect(shiftCycle("2026-12-31", data, 1)).toBe("2027-01-01");
});

it("uses the Cycle range independently of the visible calendar and other views", () => {
  const data = configuration({ dayHoursEnabled: true, startHour: 9, endHour: 17, cycleBlockDuration: 60 });
  const day = "2026-12-07";
  const count = () => cycleStats([day], data, day, 720, () => []).blocks.total;
  for (const hidden of [false, true]) {
    data.hideOutsideHours = hidden;
    data.cycleRange = "calendar";
    expect(count()).toBe(hidden ? 8 : 24);
    data.cycleRange = "full-day";
    expect(count()).toBe(24);
    data.cycleRange = "day-hours";
    expect(count()).toBe(8);
  }
  data.dayHoursEnabled = false;
  expect(count()).toBe(24);
});
