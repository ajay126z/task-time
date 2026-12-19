import { expect, it } from "vitest";
import { mergeDay } from "../src/application/recurrence-service";
import { timeBlocks } from "../src/domain/time-blocks";
import { readAllEntries } from "../src/notes/note-store";
import { parseRepeatRules } from "../src/notes/repeat-rules";

function rules(start: string, fields: string) {
  return parseRepeatRules(["```tasktime-repeat", "id: meet", "start: " + start, "frequency: " + fields, "",
    "- [ ] 09:00 - 10:00 Standup", "  - [x] Notes", "  - [[Link]]", "```"].join("\n"));
}

it.each([
  ["2028-02-29", "monthly\ninterval: 12\ncount: 2", ["2028-02-29", "2032-02-29"], ["2029-02-28", "2036-02-29"]],
  ["2027-01-31", "monthly\ncount: 2", ["2027-01-31", "2027-03-31"], ["2027-02-28", "2027-05-31"]],
  ["2027-03-13", "daily\ninterval: 2\nuntil: 2027-03-17", ["2027-03-15", "2027-03-17"], ["2027-03-14", "2027-03-19"]],
  ["2027-11-06", "daily\ninterval: 2", ["2027-11-08"], ["2027-11-07"]],
  ["2026-12-30", "weekly\nweek-start: SU\ndays: SU,WE\ninterval: 2\ncount: 3",
    ["2026-12-30", "2027-01-10", "2027-01-13"], ["2026-12-27", "2027-01-03", "2027-01-24"]]
] as const)("projects local dates from %s with %s", (start, fields, included, excluded) => {
  const series = rules(start, fields);
  for (const day of included) expect(mergeDay(day, [], series)).toMatchObject([{ start: 540, duration: 60,
    children: [{ checked: false }, { text: "[[Link]]" }] }]);
  for (const day of excluded) expect(mergeDay(day, [], series)).toEqual([]);
});

it("suppresses generated, pending and skipped dates without extending the count", () => {
  const scope = "copy:" + "a".repeat(64) + ":" + "b".repeat(64) + ":daily|||Note.md";
  const series = rules("2027-01-01", "daily\ncount: 4\nskipped: 2027-01-01\ngenerated: 2027-01-02\npending: 2027-01-03 2027-01-03 " + scope);
  for (const day of ["01", "02", "03", "05"]) expect(mergeDay("2027-01-" + day, [], series)).toEqual([]);
  const entries = readAllEntries("## Plan\n- [x] 10:00 - 11:00 Edited", "Plan");
  expect(mergeDay("2027-01-02", entries, series)).toEqual(entries);
  expect(mergeDay("2027-01-04", [], series)).toHaveLength(1);
});

it("shows a collision without charging overlapping minutes twice", () => {
  const actual = readAllEntries("## Plan\n- [ ] 09:30 - 10:30 Call", "Plan");
  const items = mergeDay("2027-01-01", actual, rules("2027-01-01", "daily"));
  expect(items.map(item => item.name)).toEqual(["Standup", "Call"]);
  expect(items[0].repeat?.conflict).toBe(true);
  expect(timeBlocks(items, 30, null).available).toBe(45);
});
