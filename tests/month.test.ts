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
  expect(configuration(null).continuousMonthAgenda).toBe(false);
  expect(configuration({ continuousMonthAgenda: false }).continuousMonthAgenda).toBe(false);
  expect(configuration(JSON.parse(JSON.stringify(configuration({ continuousMonthAgenda: false })))).continuousMonthAgenda).toBe(false);
});

it("defaults week numbers on and weekly note integration off", () => {
  expect(configuration(null)).toMatchObject({ showMonthWeeks: true, weeklyTasksEnabled: false });
  expect(configuration({ showMonthWeeks: false, weeklyTasksEnabled: true })).toMatchObject({ showMonthWeeks: false, weeklyTasksEnabled: true });
});
