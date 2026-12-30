import { weekNumber } from "../src/domain/weekly";

import { expect, it } from "vitest";
import { monthDays, shiftMonth } from "../src/ui/calendar/month";
import { configuration } from "../src/core/config";
it("aligns the six-week grid with any configured week start across year boundaries", () => {
  const days = monthDays("2027-01-15", 1);
  expect(days).toHaveLength(42);
  expect(days[0]).toBe("2026-12-28");
  expect(days[41]).toBe("2027-02-07");
  expect(new Set(days).size).toBe(42);
  expect(monthDays("2027-01-15", 0)[0]).toBe("2026-12-27");
  expect(monthDays("2027-01-15", 3)[0]).toBe("2026-12-30");
});
it("navigates months without skipping February or overflowing month-end dates", () => {
  expect(shiftMonth("2027-01-31", 1)).toBe("2027-02-28");
  expect(shiftMonth("2028-01-31", 1)).toBe("2028-02-29");
  expect(shiftMonth("2027-01-15", -1)).toBe("2026-12-15");
  expect(shiftMonth("2026-12-15", 1)).toBe("2027-01-15");
});
it("migrates the former Day horizontal layout into Circle with its timeline", () => {
  expect(configuration({ dayLayout: "horizontal" }).dayLayout).toBe("circle");
  expect(configuration({ dayLayout: "vertical" }).dayLayout).toBe("vertical");
});

it("numbers weeks at year boundaries with the configured week start", () => {
  expect(weekNumber("2026-12-07")).toEqual({ year: 2026, week: 50 });
  expect(weekNumber("2027-01-01")).toEqual({ year: 2026, week: 53 });
  expect(weekNumber("2027-01-04")).toEqual({ year: 2027, week: 1 });
  expect(weekNumber("2027-01-03", 0)).toEqual({ year: 2027, week: 1 });
});

it("defaults continuous agenda off and preserves explicit choices", () => {
  expect(configuration(null).continuousCycleAgenda).toBe(false);
  expect(configuration({ continuousMonthAgenda: false }).continuousCycleAgenda).toBe(false);
  expect(configuration(JSON.parse(JSON.stringify(configuration({ continuousMonthAgenda: false })))).continuousCycleAgenda).toBe(false);
});

it("defaults week numbers on and weekly note integration off", () => {
  expect(configuration(null)).toMatchObject({ hideCycleWeekNumbers: false, weeklyTasksEnabled: false });
  expect(configuration({ showMonthWeeks: false, weeklyTasksEnabled: true })).toMatchObject({ hideCycleWeekNumbers: true, weeklyTasksEnabled: true });
});

it.each(["detailed", "compact"])("maps %s to calendar without retaining a standalone layout", monthLayout => {
  const data = configuration({ monthLayout, showMonthWeeks: true });
  expect(data).toMatchObject({ cycleLayout: "calendar", cyclePeriod: "month", cycleEnabled: true,
    showCycleWeekNumbers: true, excludeCycleWeekends: false });
  expect(data).not.toHaveProperty("monthLayout");
  expect(configuration(data)).toEqual(data);
});

it.each([0, 10, 15, 30, 60])("imports a Month block duration of %i minutes", month => {
  const data = configuration({ blockDurations: { month } });
  expect(data.cycleBlockDuration).toBe(month || 60);
  expect(data.showCycleBlocks).toBe(month > 0);
  expect(configuration(data)).toEqual(data);
});

it.each(["calendar", "day-hours", "full-day"])("imports the %s range while keeping explicit Cycle choices", month => {
  const data = configuration({ cycleEnabled: false, cyclePeriod: "year", continuousCycleAgenda: false,
    continuousMonthAgenda: true, timeBlockCalculationRanges: { month } });
  expect(data).toMatchObject({ cycleEnabled: false, cyclePeriod: "year", cycleRange: month, continuousCycleAgenda: false });
  expect(configuration(data)).toEqual(data);
});
