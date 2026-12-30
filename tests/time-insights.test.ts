import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { compareCategories, insightPeriods, insightSummary } from "../src/domain/time-insights";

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
