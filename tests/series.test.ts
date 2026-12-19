import { expect, it } from "vitest";
import { previewDates, seriesBlock } from "../src/notes/repeat-pattern";
import { parseRepeatRules } from "../src/notes/repeat-rules";
import { remainingPattern } from "../src/notes/series";
import { firstOccurrence, lastOccurrence, validOccurrence } from "../src/domain/recurrence";

const pattern = { frequency: "monthly" as const, days: [], weekStart: "MO", interval: 1, count: 4 };
const ref = { id: "demo", date: "2028-01-31" };
const raw = ["- 09:00 - 09:30 Review"];

it("previews leap and non-leap month ends separately from same calendar dates", () => {
  const normal = seriesBlock(pattern, ref, raw).rule;
  const last = seriesBlock({ ...pattern, lastDay: true }, ref, raw).rule;
  expect(previewDates(normal)).toEqual(["2028-01-31", "2028-03-31", "2028-05-31"]);
  expect(previewDates(last)).toEqual(["2028-01-31", "2028-02-29", "2028-03-31"]);
  expect(validOccurrence(last, "2028-04-30")).toBe(true);
  expect(validOccurrence(last, "2028-05-31")).toBe(false);
  expect(remainingPattern(last, "2028-03-31").count).toBe(2);
  expect(remainingPattern(normal, "2028-03-31").count).toBe(3);
  expect(() => seriesBlock({ ...pattern, lastDay: true }, { ...ref, date: "2028-01-30" }, raw)).toThrow();
  expect(previewDates(seriesBlock({ ...pattern, lastDay: true, count: undefined }, ref, raw).rule, "2099-02-15", 1)).toEqual(["2099-02-28"]);
});

it("jumps to the next unsaved weekday across years and preserves remaining counts", () => {
  const rule = seriesBlock({ ...pattern, frequency: "weekly", days: ["MO", "WE"], count: 10 }, ref, raw).rule;
  rule.skipped.add("2028-02-02");
  rule.generated.add("2028-02-07");
  expect(previewDates(rule, "2028-02-01", 1, true)).toEqual(["2028-02-09"]);
  expect(remainingPattern(rule, "2028-02-09").count).toBe(7);
  expect(previewDates(rule, "2040-01-01")).toEqual([]);
});

it("rejects broken or branching series histories", () => {
  const { block } = seriesBlock(pattern, ref, raw);
  const child = block.replace("id: demo", "id: child\nprevious: demo");
  expect(() => parseRepeatRules(child)).toThrow();
  expect(() => parseRepeatRules([block, child].join("\n"))).toThrow();
  const parent = block.replace("id: demo", "id: demo\nstop: 2028-01-31");
  expect(() => parseRepeatRules([parent, child, child.replace("id: child", "id: other")].join("\n"))).toThrow();
});

const weekly = { frequency: "weekly" as const, weekStart: "MO", days: ["TU"], interval: 1 };
const friday = { id: "hsi-meeting", date: "2026-12-18" };

it("counts ten Tuesdays starting from a Friday lower bound", () => {
  const { rule, block } = seriesBlock({ ...weekly, count: 10 }, friday, raw);
  expect(block).toContain("start: 2026-12-18");
  expect(firstOccurrence(rule)).toBe("2026-12-22");
  expect(lastOccurrence(rule)).toBe("2027-02-23");
  const dates = previewDates(rule, friday.date, 15);
  expect(dates).toHaveLength(10);
  expect(dates[0]).toBe(firstOccurrence(rule));
  expect(dates.at(-1)).toBe(lastOccurrence(rule));
  expect(remainingPattern(rule, "2026-12-29").count).toBe(9);
  for (const day of ["2026-12-15", friday.date, "2027-03-02"]) expect(validOccurrence(rule, day)).toBe(false);
});

it("anchors multiweek intervals to week-start and handles a partial first week", () => {
  const { rule } = seriesBlock({ ...weekly, days: ["TU", "SU"], interval: 2, count: 4 }, friday, raw);
  expect(previewDates(rule, friday.date, 5)).toEqual(["2026-12-20", "2026-12-29", "2027-01-03", "2027-01-12"]);
  expect(lastOccurrence(rule)).toBe("2027-01-12");
  const sunday = { ...rule, weekStart: "SU" };
  expect(firstOccurrence(sunday)).toBe("2026-12-27");
  expect(previewDates(sunday, friday.date, 5)).toEqual(["2026-12-27", "2026-12-29", "2027-01-10", "2027-01-12"]);
});

it("calculates inclusive limits and rejects date ranges with no scheduled day", () => {
  const until = (date: string) => seriesBlock({ ...weekly, until: date }, friday, raw).rule;
  expect(lastOccurrence(until("2026-12-22"))).toBe("2026-12-22");
  expect(lastOccurrence(until("2026-12-28"))).toBe("2026-12-22");
  expect(lastOccurrence(until("2026-12-29"))).toBe("2026-12-29");
  expect(() => until("2026-12-21")).toThrow("No selected weekday");
  expect(lastOccurrence(seriesBlock(weekly, friday, raw).rule)).toBeUndefined();
  expect(lastOccurrence(seriesBlock({ ...pattern, count: 3 }, ref, raw).rule)).toBe("2028-05-31");
  expect(lastOccurrence(seriesBlock({ ...pattern, lastDay: true, count: 2 }, ref, raw).rule)).toBe("2028-02-29");
});
