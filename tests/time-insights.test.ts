import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { compareCategories, insightPeriods, insightSummary } from "../src/domain/time-insights";

const data = configuration({ cycleAnchor: "2026-12-07", cycleWeeks: 4, activityColorsEnabled: true });
const day = "2026-12-07";

it("compares days, leap months, anchored cycles and quarters across year boundaries", () => {
  expect(insightPeriods("day", "2027-01-01", data, [], 7).previous).toEqual(["2026-12-31"]);
  const march = insightPeriods("month", "2028-03-31", data, [], 7);
  expect(march.current).toHaveLength(31);
  expect(march.previous.at(-1)).toBe("2028-02-29");
  const cycle = insightPeriods("cycle", day, data, [], 7);
  expect(cycle.previous).toHaveLength(28);
  expect(cycle.previous.at(-1)).toBe("2026-12-06");
  const quarter = insightPeriods("cycle", "2028-02-10", { ...data, cyclePeriod: "quarter" }, [], 7);
  expect(quarter.current).toHaveLength(91);
  expect(quarter.previous[0]).toBe("2027-10-01");
  expect(quarter.previous.at(-1)).toBe("2027-12-31");
});

it("compares the previous page for short weeks and respects the full-week scope", () => {
  const days = [day, "2026-12-08", "2026-12-09"];
  expect(insightPeriods("week", day, data, days, 3).previous).toEqual(["2026-12-04", "2026-12-05", "2026-12-06"]);
  const full = insightPeriods("week", day, { ...data, weekBlockScope: "full-week" }, days, 3);
  expect(full.current).toHaveLength(7);
  expect(full.previous.at(-1)).toBe("2026-12-06");
  expect(insightPeriods("week", day, data, days, 7).previous[0]).toBe("2026-11-30");
});

it("keeps past bookings, prorates day hours, excludes weekends and attributes overlaps only once", () => {
  const settings = configuration({ ...data, weekBlockScope: "workweek", weekendDays: [5, 6],
    startHour: 8, startMinute: 30, endHour: 17, dayHoursEnabled: true,
    timeBlockCalculationRanges: { week: "day-hours" } });
  const summary = insightSummary("week", [day, "2026-12-11"], settings, "2027-01-01", 0, () => [
    { id: "a", name: "#task/work", start: 480, duration: 90, done: true },
    { id: "b", name: "#task/health", start: 555, duration: 45, plainBullet: true },
  ], () => [{ id: "c", name: "All day", allDay: true, start: 0, duration: 0 }]);
  expect(summary).toMatchObject({ capacity: 510, scheduled: 90, unplanned: 420, futureFree: 0, done: 1, tasks: 2 });
  expect(summary.entries.get("#task/work")?.[0].minutes).toBe(60);
  expect(summary.entries.get("#task/health")?.[0].minutes).toBe(30);
  expect(summary.scheduled / summary.duration).toBe(1.5);
});

it("compares categories including those appearing only in the previous period", () => {
  const summarize = (name: string) => insightSummary("day", [day], data, day, 0,
    () => [{ id: "x", name, start: 600, duration: 30 }], () => []);
  expect(compareCategories(summarize("#task/meeting"), summarize("Other"))).toMatchObject([
    { name: "Meeting", minutes: 30, previous: 0 }, { name: "Uncategorized", minutes: 0, previous: 30 },
  ]);
});
