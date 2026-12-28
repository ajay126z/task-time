import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { categoryBatch, activityColor, activityColors, activitySummary, withCategory } from "../src/domain/activity-colors";

const rules = [
  { tag: "#work", color: "#1370ae" },
  { tag: "#work/深度", color: "#e29816" },
];

it("uses exact, case-insensitive standalone tags in rule order", () => {
  expect(activityColor("Read #work/深度 #WORK", rules)).toBe(rules[0]);
  expect(activityColor("Read #work/深度", rules)).toBe(rules[1]);
  for (const name of ["#workout", "#work/more", "x#work", "[[A #work B]]", "[A #work B](url)", "`sample #work here`", "<!-- #work -->"]) {
    expect(activityColor(name, rules)).toBeUndefined();
  }
});
it("updates only configured category tokens and keeps the block ID last", () => {
  const title = "Write #WORK #other [[Case #work A]] `#work` [see #work here](url) <!-- #work --> 🔼 ^abc-4";
  const changed = withCategory(title, "#work/深度", rules);
  expect(changed).toBe("Write #other [[Case #work A]] `#work` [see #work here](url) <!-- #work --> 🔼 #work/深度 ^abc-4");
  expect(withCategory(changed, "", rules)).toBe(title.replace("#WORK ", ""));
  expect(withCategory("A #work #work/深度 #workout", "#work", rules)).toBe("A #workout #work");
  expect(withCategory(title, "#unknown", rules)).toBe(title);
});

it("persists only valid tag and color pairs, preserving intentionally empty lists", () => {
  expect(activityColors([null, {}, { ...rules[0], title: "private" }, { tag: "#WORK", color: "#abcdef" },
    { tag: "#bad", color: "url(x)" }, { tag: "", color: "#012345" }, { tag: "#two tags", color: "#abcdef" }])).toEqual([rules[0]]);
  expect(configuration({ activityColors: [] }).activityColors).toEqual([]);
  expect(configuration({ blockDensity: "huge", blockSpacing: -9 })).toMatchObject({
    blockSpacing: 2, blockDensity: "standard", activityColorsEnabled: false,
  });
});
it("counts actual visible minutes, merging overlaps by activity and date without mutating entries", () => {
  const task = { id: "a", start: 510, duration: 50, name: "A #work" };
  const event = { ...task, id: "b", start: 550, name: "B #work", plainBullet: true };
  const other = { ...task, id: "c", start: 580, name: "C #work/深度", done: true };
  const first = [event, task, other, { ...task, start: 540, allDay: true }];
  const { colors, totals } = activitySummary(["a", "b"], { a: first, b: [task], hidden: [other] }, rules, 540, 590);
  expect(totals.get("#work")).toBe(70);
  expect(totals.get("#work/深度")).toBe(10);
  expect(colors.get(event)).toBe(rules[0]);
  expect(colors.get(other)).toBe(rules[1]);
  expect(first[0]).toBe(event);
});

it("keeps icon IDs with renamed category aliases and clears them independently", () => {
  const original = { ...rules[0], icon: "lucide-star" };
  const renamed = categoryBatch([{ ...original, original, tag: "#office" }]).rules!;
  expect(activityColor("Review #work", renamed)?.icon).toBe("lucide-star");
  expect(configuration({ activityColors: renamed }).activityColors).toEqual(renamed);
  expect(categoryBatch([{ ...original, original, icon: undefined }]).rules).toEqual([rules[0]]);
  expect(activityColors([{ ...original, icon: "<svg>" }])).toEqual([rules[0]]);
});
