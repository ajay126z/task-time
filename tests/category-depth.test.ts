import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { activityColor, categoryBatch, categoryDisplay, categoryTree, quickCategories, visibleCategories, withCategory } from "../src/domain/activity-colors";
import { categoryGroups, categoryMatches, flattenGroups, groupMinutes, legendBranch } from "../src/domain/category-groups";
import { destination, type CategoryNode } from "../src/domain/category-organizer";
import { paintChoices } from "../src/domain/block-paint";
import { compareCategories, insightSummary, trendMinutes } from "../src/domain/time-insights";
import { editorCategoryTitle } from "../src/ui/editor-categories";

const path = "#time/body/exercise/strength/upper/chest";
const tags = [1, 2, 3, 4, 5].map(n => path.split("/").slice(0, n + 1).join("/"));
const all = tags.map((tag, i) => ({ tag, color: i ? "#ababab" : "#123456", icon: "heart",
  inheritColor: !!i, inheritIcon: !!i && i !== 2, ...(i === 2 && { icon: "star" }) }));
const settings = (depth: unknown) => configuration({ activityColorsEnabled: true, activityColors: all,
  categoryRootTag: "#time", categoryDepth: depth, cycleRange: "full-day", excludeCycleWeekends: false });
const day = "2026-12-30";
const entries = tags.map((tag, i) => ({ id: String(i), name: "Test " + tag, start: 480 + 60 * i, duration: 60 }));

it.each([undefined, 0, -1, 2.5, 6, "5", null])("defaults invalid depth %s to two", value => {
  expect(settings(value).categoryDepth).toBe(2);
});

it.each([1, 2, 3, 4, 5])("preserves scheduled time and comparisons at depth %i", depth => {
  const data = settings(depth);
  const current = insightSummary([day], data, day, 0, () => entries, () => []);
  const previous = insightSummary([day], data, day, 0, () => entries.slice(-1), () => []);
  const [group] = categoryGroups(compareCategories(current, previous), current.rules);
  expect(group.minutes).toBe(300);
  expect(group.previous).toBe(60);
  expect(current.scheduled).toBe(300);
  expect(current.allocation).toHaveLength(depth);
  expect(current.entries.get(tags[depth - 1])).toHaveLength(6 - depth);
  expect(groupMinutes(group, current.rows.get(day)!.categories)).toBe(300);
  expect(trendMinutes(current, group.tag)).toBe(300);
  expect(current.filters.map(item => item.tag)).toEqual(flattenGroups([group]).map(item => item.tag));
  expect(configuration(data).activityColors).toEqual(settings(5).activityColors);
  expect(configuration(data).categoryDepth).toBe(depth);
});

it("retains exact title tokens, hidden shortcut choices and inheritance after restoring depth", () => {
  const data = settings(2);
  const visible = visibleCategories(data);
  const title = "Press " + path + " ^note";
  expect(activityColor(title, visible)?.tag).toBe(tags[1]);
  expect(categoryDisplay("Press " + path, visible)).toBe("Press · Exercise");
  expect(editorCategoryTitle(title, data.activityColors).initialName).toBe(title);
  expect(withCategory(title, tags[0], visible)).toBe("Press " + tags[0] + " ^note");
  expect(quickCategories(visible, [path])).toHaveLength(2);
  expect(paintChoices(data, entries).some(choice => choice.name.includes(path))).toBe(false);
  data.categoryDepth = 5;
  expect(activityColor(title, visibleCategories(data))).toMatchObject({ tag: path, color: "#123456", icon: "star" });
  expect(quickCategories(visibleCategories(data), [path])[0].tag).toBe(path);
  expect(quickCategories(visibleCategories(data), [path], [path])).toHaveLength(4);
});

it("rejects a sixth level and leaves saved paths untouched when lowering the limit", () => {
  expect(categoryBatch(all, 5).rules).toHaveLength(5);
  expect(categoryBatch(all, 4).error).toBeTruthy();
  expect(categoryBatch([...all, { tag: path + "/extra", color: "#123456" }], 5).error).toBeTruthy();
  expect(categoryBatch(all.map(original => ({ ...original, original })), 1).rules).toHaveLength(5);
});

it("drills through subgroups without counting direct bookings twice or matching similar prefixes", () => {
  const data = settings(5);
  const stats = insightSummary([day], data, day, 0, () => entries, () => []);
  expect(legendBranch(stats.groups, path)?.tag).toBe(tags[3] + "/*");
  expect(legendBranch(stats.groups, tags[2] + "/*")?.minutes).toBe(180);
  expect(trendMinutes(stats, tags[2])).toBe(60);
  expect(categoryMatches(tags[1] + "/*", path)).toBe(true);
  expect(categoryMatches(tags[1] + "/*", tags[1] + "-other")).toBe(false);
  expect(categoryTree([...all].reverse()).map(row => row.rule.tag)).toEqual(tags);
});

it("moves complete branches, checks subtree height and rejects cycles", () => {
  const list: CategoryNode[] = [];
  for (const tag of tags) list.push({ tag, segment: tag.split("/").pop()!, parent: list.at(-1), removed: false });
  const other = { tag: "#time/other", segment: "other", removed: false };
  list.push(other);
  expect(destination(list, list[0], other, "inside", false, 5)).toBeUndefined();
  expect(destination(list, list[1], list[4], "after", false, 5)).toBeUndefined();
  expect(destination(list, list[1], other, "inside", false, 5)?.order).toEqual([list[0], other, ...list.slice(1, 5)]);
  expect(destination(list, list[2], list[2], "outside", false, 5)?.group).toEqual(list.slice(2, 5));
});

it("clips overlap once before rolling up direct and nested time across days", () => {
  const activities = [
    { id: "1", name: "First " + tags[1], start: 540, duration: 45 },
    { id: "2", name: "Second " + path, start: 570, duration: 60 },
    { id: "3", name: "Other #unrelated", start: 660, duration: 30 },
  ];
  for (const depth of [5, 2, 1, 5]) {
    const stats = insightSummary([day, "2026-12-31"], settings(depth), day, 0, () => activities, () => []);
    expect(stats.scheduled).toBe(240);
    expect(stats.groups.map(group => group.minutes)).toEqual([180, 60]);
    expect(stats.groups[1].name).toBe("Uncategorized");
    expect(stats.groups.reduce((sum, group) => sum + group.minutes, 0)).toBe(stats.scheduled);
    expect(trendMinutes(stats, stats.groups[0].tag)).toBe(180);
  }
});

it("preserves precedence and pending paths through depth changes without matching unknown descendants", () => {
  const data = settings(5);
  data.activityColors[4].pendingTags = ["#old/bench"];
  const title = [tags[0], tags[2], "#old/bench"].join(" ");
  expect(activityColor(title, visibleCategories(data))?.tag).toBe(path);
  data.categoryDepth = 1;
  const visible = visibleCategories(data);
  expect(activityColor(title, visible)?.tag).toBe(tags[0]);
  expect(activityColor(path + "/other", visible)).toBeUndefined();
  expect(activityColor("[[" + path + "]]", visible)).toBeUndefined();
  expect(withCategory("Test #old/bench #other", "", visible)).toBe("Test #other");
  expect(data.activityColors[4].pendingTags).toEqual(["#old/bench"]);
});
