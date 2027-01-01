import { expect, it, vi } from "vitest";
import type { TFile, Vault } from "obsidian";
import { updatedHiddenCategories } from "../src/domain/category-organizer";
import { configuration } from "../src/core/config";
import { categoryTitle } from "../src/domain/block-paint";
import { activityColor, categoryBatch, categoryDisplay, categoryParts, quickCategories, suggestActivityTag, withCategory } from "../src/domain/activity-colors";
import { updateCategoryText } from "../src/notes/category-update";
import { applyCategoryUpdates } from "../src/application/category-update";

vi.mock("../src/integrations/daily", () => ({}));
vi.mock("../src/integrations/weekly-notes", () => ({}));

it("keeps category colors with their labels and preserves links and unconfigured tags", () => {
  const work = { tag: "#task/work", pendingTags: ["#office"], color: "#4789e6" };
  const gym = { tag: "#task/gym", color: "#26976c" };
  const title = "Read [[Plan|Brief]] #other #office #task/work #task/gym";
  expect(categoryParts(title, [gym, work])).toEqual({ name: "Read [[Plan|Brief]] #other", categories: [work, gym] });
  expect(categoryParts(title)).toEqual({ name: title, categories: [] });
  expect(categoryParts("Gym #task/gym", [gym])).toEqual({ name: "Gym", categories: [] });
  expect(categoryParts("#office", [work])).toEqual({ name: "", categories: [work] });
});

const data = configuration({ noteHeading: "Tasks", weeklyTaskHeading: "Week" });
const replacements = new Map([["#work", "#task/office"]]);
const color = "#123456";

it("uses a single configurable root and limits new tags to two levels below it", () => {
  expect(data.categoryRootTag).toBe("#task");
  const saved = configuration({ categoryRootTag: " area " });
  expect(saved.categoryRootTag).toBe("#area");
  expect(saved.activityColors).toEqual(data.activityColors);
  expect(suggestActivityTag("Deep work", saved.categoryRootTag)).toBe("#area/deep-work");
  for (const categoryRootTag of ["", "#123", "area/work", "#bad tag", null]) {
    expect(configuration({ categoryRootTag }).categoryRootTag).toBe("#task");
  }
  const tag = "#area/work/meetings";
  expect(categoryBatch([{ tag, color }]).rules).toEqual([{ tag, color }]);
  const legacy = { tag: tag + "/daily", color };
  expect(categoryBatch([legacy]).error).toContain("two levels");
  expect(categoryBatch([{ ...legacy, original: legacy }]).rules).toEqual([legacy]);
  expect(categoryBatch([{ ...legacy, original: legacy, tag: tag + "/weekly" }]).error).toContain("two levels");
});

it("saves all tags together and preserves previous colors through repeated renames and reload", () => {

  const original = { tag: "#work", color, pendingTags: ["#job"] };
  const { rules } = categoryBatch([{ original, tag: "task/office", color }, { tag: "#task/meeting", color }, { tag: "", color }]);
  const saved = configuration({ activityColors: rules, updateCategoryNotes: true });
  expect(saved).not.toHaveProperty("updateCategoryNotes");
  expect(saved.activityColors).toHaveLength(2);
  expect(activityColor("#job #WORK", saved.activityColors)).toBeUndefined();
  for (const tag of ["#task/office", "#TASK/OFFICE"]) {
    expect(activityColor(tag, saved.activityColors)).toBe(saved.activityColors[0]);
    expect(categoryDisplay("Plan " + tag, saved.activityColors)).toBe("Plan · Office");
    expect(withCategory("Plan " + tag, "#task/meeting", saved.activityColors)).toBe("Plan #task/meeting");
  }
  expect(categoryDisplay("Meeting #task/meeting", rules)).toBe("Meeting");
  expect(categoryDisplay("Read #other [[A #work B]] #task/meeting", rules)).toBe("Read #other [[A #work B]] · Meeting");
  expect(original.tag).toBe("#work");
});

it("rejects the whole draft on invalid or duplicate tags and gives reused names precedence", () => {
  for (const tag of ["#WORK", "bad tag", "#task//x"]) {
    expect(categoryBatch([{ tag: "work", color }, { tag, color }]).rules).toBeUndefined();
  }
  const { rules } = categoryBatch([{ original: { tag: "#work", color }, tag: "office", color }, { tag: "work", color }]);
  expect(rules?.[0].pendingTags).toBeUndefined();
});

it("rewrites only planner titles, preserving exact Markdown, metadata, children and line endings", () => {
  const before = "---\ntags: #work\n---\n## Tasks\r\n* [X] #WORK 9:00 – 10:00 [[Docs #work link]] #work/a ^id\r\n" +
    "  - [ ] Child #work\n- 11:00 - 11:30 Test #work <!-- #work -->\n- [ ] Later #work\n" +
    "~~~\n- [ ] Example #work\n~~~\n## Other\n- 10:00 - 11:00 Outside #work\n";
  const expected = before.replace("#WORK", "#task/office").replace("Test #work", "Test #task/office").replace("Later #work", "Later #task/office");
  expect(updateCategoryText(before, "daily", data, replacements)).toBe(expected);
  expect(updateCategoryText(expected, "daily", data, replacements)).toBe(expected);
  const weekly = "## Week\n- [ ] Read #work\n## Other\n- [ ] Stay #work";
  expect(updateCategoryText(weekly, "weekly", data, replacements)).toBe(weekly.replace("Read #work", "Read #task/office"));
});

it("changes only the repeat template title", () => {
  const fence = "~~~tasktime-repeat\nid: call\nstart: 2026-12-04\nfrequency: daily\n\n- 10:00 - 11:00 Call #work\n  - Notes #work\n~~~";
  const before = "#work\n" + fence;
  expect(updateCategoryText(before, "rules", data, replacements)).toBe(before.replace("Call #work", "Call #task/office"));
});

it("preflights the whole batch and rejects changes between the preview and the write", async () => {
  const writes = ["one", "two"].map(path => ({ path, file: { path } as TFile, before: "old", after: "new" }));
  const process = vi.fn((_file: TFile, replace: (value: string) => string) => replace("concurrent edit"));
  const vault = { getFileByPath: (path: string) => writes.find(w => w.path === path)?.file,
    read: vi.fn().mockResolvedValue("old").mockResolvedValueOnce("old").mockResolvedValueOnce("edited"), process };
  const apply = () => applyCategoryUpdates(vault as unknown as Vault, writes, () => true);
  await expect(apply()).rejects.toThrow("two");
  expect(process).not.toHaveBeenCalled();
  await expect(apply()).rejects.toThrow("one");
});

it("keeps names separate from tag identities through save, reload and quick add", () => {
  expect(suggestActivityTag("  Deep   Work! ")).toBe("#task/deep-work");
  expect(suggestActivityTag("運動")).toBe("#task/運動");
  const original = { tag: "#task/dev", color };
  const result = categoryBatch([{ ...original, original, name: "  Product engineering  " }]);
  const rules = configuration({ activityColors: result.rules }).activityColors;
  expect(rules).toEqual([{ ...original, name: "Product engineering" }]);
  expect(categoryTitle(rules[0])).toBe("Product engineering #task/dev");
  expect(categoryDisplay("Review #task/dev", rules)).toBe("Review · Product engineering");
  expect(categoryDisplay(categoryTitle(rules[0]), rules)).toBe("Product engineering");
  expect(categoryDisplay("Review #task/dev", [{ ...original, name: "" }])).toBe("Review · Dev");
});

it("resolves inherited styles independently, including after a parent change or removal", () => {
  const work = { tag: "#area/work", color, icon: "star" };
  const child = { tag: "#Area/Work/calls", color: "#ffffff", inheritColor: true, inheritIcon: true };
  const fixed = { tag: "#area/work/reading", color: "#ffffff", icon: "book" };
  const saved = categoryBatch([child, work, fixed]).rules!;
  expect(saved[0]).toMatchObject({ color, icon: "star" });
  expect(saved[2]).toEqual(fixed);
  const updated = configuration({ activityColors: [{ ...saved[0], inheritIcon: false }, { ...work, color: "#abcdef", icon: "calendar" }] });
  expect(updated.activityColors[0]).toMatchObject({ color: "#abcdef", icon: "star" });
  expect(configuration({ activityColors: [saved[0]] }).activityColors).toEqual([{ tag: child.tag, color, icon: "star" }]);
  expect(configuration({ activityColors: [saved[0], { tag: work.tag, color }] }).activityColors[0].icon).toBeUndefined();
});

it("prefers an explicit child over its parent while respecting unrelated category precedence", () => {
  const work = { tag: "#task/work", color };
  const child = { tag: "#task/work/calls", pendingTags: ["#sync"], color };
  const other = { tag: "#task/home", color };
  const name = "Team #task/work #sync #task/home";
  expect(activityColor(name, [work, child, other])).toBe(child);
  expect(activityColor(name, [other, work, child])).toBe(other);
  expect(activityColor("Team #task/work/unknown", [work, child])).toBeUndefined();
});

it("keeps Quick Add order independent, follows pending tags and appends new categories", () => {
  const { quickCategoryOrder } = configuration({ quickCategoryOrder: ["#task/work/design", "#task/work/design", null, 45, "#removed"] });
  expect(quickCategoryOrder).toEqual(["#task/work/design", "#removed"]);
  const color = "#345678";
  const work = { tag: "#area/work", color };
  const child = { tag: "#area/work/design", color, pendingTags: ["#task/work/design"] };
  const other = { tag: "#area/home", color };
  const rules = [work, other, child];
  expect(quickCategories(rules, quickCategoryOrder)).toEqual([child, work, other]);
  expect(quickCategories(rules, [])).toEqual([work, child, other]);
  expect(rules).toEqual([work, other, child]);
});

it("hides only selected Quick Add shortcuts, retaining pending tags, order and new categories", () => {
  const color = "#345678";
  const work = { tag: "#area/work", color };
  const calls = { tag: "#area/work/calls", pendingTags: ["#task/work/calls"], color };
  const other = { tag: "#area/home", color };
  const rules = [work, calls, other];
  const order = [calls.tag, work.tag];
  const hidden = configuration({ hiddenQuickCategories: ["#TASK/work/calls", null, 3, "#TASK/work/calls"] }).hiddenQuickCategories;
  expect(hidden).toEqual(["#TASK/work/calls"]);
  expect(quickCategories(rules, order, hidden)).toEqual([work, other]);
  expect(quickCategories(rules, order, [work.tag])).toEqual([calls, other]);
  expect(quickCategories(rules, order, configuration({}).hiddenQuickCategories)).toEqual([calls, work, other]);
  expect(quickCategories(rules, order, rules.map(rule => rule.tag))).toEqual([]);
  expect(activityColor("Review #area/work/calls", rules)).toBe(calls);
});

it("keeps existing favorites, fills up to eight initially and leaves additions searchable", () => {
  const rules = Array.from({ length: 12 }, (_, i) => ({ tag: "#task/category-" + i, color: "#123456" }));
  const initial = updatedHiddenCategories([], [], rules, rules.map(() => undefined));
  expect(quickCategories(rules, [], initial)).toEqual(rules.slice(0, 8));
  expect(updatedHiddenCategories([], [], rules, rules)).toEqual([]);
  const before = rules.slice(0, -1);
  const hidden = updatedHiddenCategories([rules[0].tag], [], rules, before);
  expect(hidden).toEqual([rules[0].tag, rules[11].tag]);
  expect(updatedHiddenCategories([], [rules[0].tag], rules, before)).toEqual([rules[11].tag]);
});
