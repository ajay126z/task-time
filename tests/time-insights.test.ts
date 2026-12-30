import { categoryGroups, groupMinutes } from "../src/domain/category-groups";
import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { compareCategories, insightPeriods, insightSummary, rangeError, trendPeriods, trendMinutes } from "../src/domain/time-insights";

const data = configuration({ cycleAnchor: "2026-12-07", cycleWeeks: 4, activityColorsEnabled: true });
const day = "2026-12-07";

it("compares anchored cycles and quarters across year boundaries", () => {
  const cycle = insightPeriods(day, data);
  expect(cycle.previous).toHaveLength(28);
  expect(cycle.previous.at(-1)).toBe("2026-12-06");
  const quarter = insightPeriods("2028-02-10", { ...data, cyclePeriod: "quarter" });
  expect(quarter.current).toHaveLength(91);
  expect(quarter.previous[0]).toBe("2027-10-01");
  expect(quarter.previous.at(-1)).toBe("2027-12-31");
});

it("keeps past bookings, prorates day hours, excludes weekends and attributes overlaps only once", () => {
  const settings = configuration({ ...data, excludeCycleWeekends: true, weekendDays: [5, 6],
    startHour: 8, startMinute: 30, endHour: 17, dayHoursEnabled: true,
    cycleRange: "day-hours" });
  const summary = insightSummary([day, "2026-12-11"], settings, "2027-01-01", 0, () => [
    { id: "a", name: "#task/work", start: 480, duration: 90, done: true },
    { id: "b", name: "#task/health", start: 555, duration: 45, plainBullet: true },
  ], () => [{ id: "c", name: "All day", allDay: true, start: 0, duration: 0 }]);
  expect(summary).toMatchObject({ capacity: 510, scheduled: 90, unplanned: 420, futureFree: 0, done: 1, tasks: 2 });
  expect(summary.entries.get("#task/work")?.[0].minutes).toBe(60);
  expect(summary.entries.get("#task/health")?.[0].minutes).toBe(30);
  expect(summary.scheduled / summary.duration).toBe(1.5);
});

it("compares categories including those appearing only in the previous period", () => {
  const summarize = (name: string) => insightSummary([day], data, day, 0,
    () => [{ id: "x", name, start: 600, duration: 30 }], () => []);
  expect(compareCategories(summarize("#task/meeting"), summarize("Other"))).toMatchObject([
    { name: "Meeting", minutes: 30, previous: 0 }, { name: "Uncategorized", minutes: 0, previous: 30 },
  ]);
});

it("compares a leap calendar year with the full prior year", () => {
  const period = insightPeriods("2028-02-29", configuration({ cyclePeriod: "year" }));
  expect(period.current).toHaveLength(366);
  expect(period.previous).toHaveLength(365);
  expect(period.previous[0]).toBe("2027-01-01");
  expect(period.previous.at(-1)).toBe("2027-12-31");
});

it("compares a full calendar month with its preceding month of a different length", () => {
  const periods = insightPeriods("2028-03-31", configuration({ cyclePeriod: "month" }));
  expect(periods.current).toHaveLength(31);
  expect(periods.previous).toHaveLength(29);
  expect(periods.previous.at(-1)).toBe("2028-02-29");
});

it("rolls up clipped minutes once and keeps previous-only children available for comparison", () => {
  const settings = configuration({ ...data, activityColors: ["work", "work/calls", "work/design"].map(name => ({
    tag: "#area/" + name, color: "#123456",
  })) });
  const read = (date: string) => insightSummary([date], settings, day, 0, () => date === day ? [
    { id: "1", name: "#area/work", start: 600, duration: 60 },
    { id: "2", name: "#area/work #area/work/calls", start: 630, duration: 60 },
    { id: "3", name: "Other", start: 720, duration: 20 },
  ] : [{ id: "4", name: "#area/work/design", start: 600, duration: 40 }], () => []);
  const current = read(day), previous = read("2026-11-30");
  expect(current.groups.reduce((sum, group) => sum + group.minutes, 0)).toBe(current.scheduled);
  expect(groupMinutes(current.groups[0], current.rows.get(day)!.categories)).toBe(90);
  const [group] = categoryGroups(compareCategories(current, previous), settings.activityColors);
  expect(group).toMatchObject({ name: "Work", minutes: 90, previous: 40 });
  expect(group.children.map(item => [item.name, item.minutes, item.previous])).toEqual([
    ["Calls", 30, 0], ["Design", 0, 40], ["Work only", 60, 0],
  ]);
});

it("defaults to matching counted days through today and skips configured weekends", () => {
  const settings = configuration({ cyclePeriod: "month", excludeCycleWeekends: true, weekendDays: [0, 6] });
  const period = insightPeriods("2028-03-31", settings, "2028-03-05");
  expect(period.mode).toBe("progress");
  expect(period.current).toEqual(["2028-03-01", "2028-03-02", "2028-03-03"]);
  expect(period.previous).toEqual(["2028-02-01", "2028-02-02", "2028-02-03"]);
  expect(period.cycle.days).toHaveLength(31);
  expect(insightPeriods("2028-03-31", settings, "2028-04-01").mode).toBe("full");
  expect(insightPeriods("2028-03-31", settings, "2028-02-01").mode).toBe("full");
  expect(insightPeriods("2028-04-01", settings, "2028-04-02").current).toEqual([]);
});

it("caps progress at the shorter period and supports full, prior year and custom cycles", () => {
  const settings = configuration({ cyclePeriod: "month", excludeCycleWeekends: false });
  const date = "2028-03-31";
  const progress = insightPeriods(date, settings, date);
  expect(progress.current).toHaveLength(29);
  expect(progress.previous).toHaveLength(29);
  expect(insightPeriods(date, settings, date, "full").current).toHaveLength(31);
  expect(insightPeriods("2028-02-29", settings, date, "year").previous.at(-1)).toBe("2027-02-28");
  expect(insightPeriods(date, settings, date, "custom", "2025-06-21").previous[0]).toBe("2025-06-01");
  expect(insightPeriods(date, settings, date, "custom", date).previous[0]).toBe("2028-02-01");
  expect(insightPeriods(day, data, day, "year").previous[0]).toBe("2025-12-08");
});

it("compares exact inclusive ranges across leap days and year boundaries", () => {
  const compare = (start: string, end: string) =>
    insightPeriods(day, data, day, "range", undefined, { start, end });
  expect(compare("2024-02-28", "2024-03-01").previous).toEqual(["2024-02-28", "2024-02-29", "2024-03-01"]);
  expect(compare("2025-12-31", "2026-01-01").previous).toEqual(["2025-12-31", "2026-01-01"]);
  expect(compare("2026-12-06", "2026-12-06").previous).toEqual(["2026-12-06"]);
  expect(compare("2026-11-01", "2026-11-03").current).toEqual(insightPeriods(day, data).current);
});

it("rejects incomplete, invalid, reversed and overlapping comparison dates", () => {
  for (const [start, end] of [["", day], ["2026-02-29", "2026-03-01"], ["2026-11-05", "2026-11-04"],
    ["2026-11-30", day]]) expect(rangeError({ start, end }, "2026-12-06")).toBeTruthy();
});

it("anchors six consecutive cycles at the selection independently of custom comparisons", () => {
  const year = configuration({ cyclePeriod: "year" });
  const periods = insightPeriods("2028-03-21", year, "2030-01-01", "range", undefined,
    { start: "2019-03-01", end: "2019-04-30" });
  const windows = trendPeriods(periods, year);
  expect(windows.map(days => days[0])).toEqual([2023, 2024, 2025, 2026, 2027, 2028].map(y => y + "-01-01"));
  expect(windows.map(days => days.length)).toEqual([365, 366, 365, 365, 365, 366]);
  expect(new Set(windows.flat()).size).toBe(2192);
  const weeks = trendPeriods(insightPeriods(day, data), data);
  expect(weeks.map(days => days.length)).toEqual(Array(6).fill(28));
  expect(weeks[4].at(-1)).toBe("2026-12-06");
});

it("compares the same counted weekdays in monthly history", () => {
  const settings = configuration({ cyclePeriod: "month", excludeCycleWeekends: true, weekendDays: [0, 6] });
  const windows = trendPeriods(insightPeriods("2028-03-01", settings, "2028-03-05"), settings);
  expect(windows.every(days => days.length === 3)).toBe(true);
  expect(windows[3]).toEqual(["2028-01-03", "2028-01-04", "2028-01-05"]);
});

it("keeps parent, direct bookings, historical children and uncategorized trend totals distinct", () => {
  const stats = { scheduled: 90, capacity: 120, allocation: [
    { tag: "#task/work", name: "Work", minutes: 10 }, { tag: "#task/work/calls", name: "Calls", minutes: 30 },
    { tag: "#task/work/design", name: "Design", minutes: 40 }, { tag: "", name: "Uncategorized", minutes: 10 },
  ] };
  expect(trendMinutes(stats)).toBe(90);
  expect(trendMinutes(stats, "#task/work/*")).toBe(80);
  expect(trendMinutes(stats, "#task/work")).toBe(10);
  expect(trendMinutes(stats, "#task/work/calls")).toBe(30);
  expect(trendMinutes(stats, "")).toBe(10);
});
