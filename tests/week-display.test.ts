import { expect, it } from "vitest";
import { visibleWeekDays } from "../src/domain/weekly";

it("keeps custom week order and year boundaries when hiding weekends", () => {
  const date = "2027-01-01";
  expect(visibleWeekDays(date, { weekStartsOn: 3, weekDaysShown: "workweek" }))
    .toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-04", "2027-01-05"]);
  expect(visibleWeekDays(date, { weekStartsOn: 3, weekDaysShown: 4 }))
    .toEqual(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
});
