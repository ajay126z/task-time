import { expect, it } from "vitest";
import { validActivityInput } from "../src/domain/activity-input";

it("accepts exact midnight endings and rejects invalid dates and durations", () => {
  expect(validActivityInput("2026-11-29", 1410, 30)).toBe(true);
  for (const [date, start, duration] of [
    ["2026-02-30", 540, 30], ["", 540, 30], ["2026-11-29", NaN, 30],
    ["2026-11-29", 1430, 30], ["2026-11-29", 540, 0], ["2026-11-29", 540, 9],
    ["2026-11-29", 540, 30.5],
  ] as [string, number, number][]) expect(validActivityInput(date, start, duration)).toBe(false);
});
