import { expect, it } from "vitest";
import { previewDates, seriesBlock } from "../src/notes/repeat-pattern";
import { parseRepeatRules } from "../src/notes/repeat-rules";
import { remainingPattern } from "../src/notes/series";
import { validOccurrence } from "../src/domain/recurrence";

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
  rule.saved.set("2028-02-07", "2028-02-08");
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
