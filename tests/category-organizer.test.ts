import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { destination, dropZone, remapFilter, remapShortcuts, stageCategories, type CategoryNode } from "../src/domain/category-organizer";
import { activityColor, categoryBatch } from "../src/domain/activity-colors";

const node = (segment: string, parent?: CategoryNode): CategoryNode => ({
  segment, parent, tag: (parent?.tag ?? "#time") + "/" + segment, removed: false,
});
const work = node("work"), calls = node("calls", work), meeting = node("meeting"), home = node("home");
const list = [work, calls, meeting, home];

it("distinguishes insertion, nesting and outdent zones", () => {
  expect([0, .24, .25, .5, .75, .76, 1].map(n => dropZone(n, false)))
    .toEqual(["before", "before", "inside", "inside", "inside", "after", "after"]);
  expect(dropZone(.5, true)).toBe("outside");
});

it("places a child first below open parents and last on the parent", () => {
  expect(destination(list, meeting, work, "after", true)).toMatchObject({ parent: work, order: [work, meeting, calls, home] });
  expect(destination(list, home, work, "after", false)).toMatchObject({ parent: undefined, order: [work, calls, home, meeting] });
  expect(destination(list, home, work, "inside", false)).toMatchObject({ parent: work, order: [work, calls, home, meeting] });
});

it("moves whole groups and lifts or reparents a child without mutating the draft", () => {
  expect(destination(list, work, home, "after", false)?.order).toEqual([meeting, home, work, calls]);
  expect(destination(list, calls, calls, "outside", false)?.parent).toBeUndefined();
  expect(destination(list, calls, home, "inside", false)).toMatchObject({ parent: home, order: [work, meeting, home, calls] });
  expect(calls.parent).toBe(work);
});

it("blocks cycles, third levels, removed targets and duplicate segments", () => {
  expect(destination(list, work, calls, "inside", true)).toBeUndefined();
  expect(destination(list, meeting, calls, "inside", true)).toBeUndefined();
  expect(destination(list, work, meeting, "inside", false)).toBeUndefined();
  expect(destination(list, home, { ...work, removed: true }, "before", false)).toBeUndefined();
  const clash = node("CALLS");
  expect(destination([...list, clash], clash, work, "inside", false)).toBeUndefined();
});

it("imports legacy aliases only as pending work, preserves shortcut choices and finishes cleanly", () => {
  const old = configuration({ activityColors: [{ tag: meeting.tag, aliases: ["#meeting", "#MEETING", work.tag], color: "#aabbcc" },
    { tag: work.tag, color: "#112233" }] }).activityColors;
  expect(old[0].pendingTags).toEqual(["#meeting"]);
  const next = "#time/work/meeting";
  const staged = stageCategories([{ ...old[0], tag: next }, old[1]], old);
  const resumed = configuration({ activityColors: staged }).activityColors;
  expect(resumed[0].pendingTags).toEqual([meeting.tag, "#meeting"]);
  expect(activityColor("#meeting", resumed)?.tag).toBe(next);
  expect(remapShortcuts(["#meeting", work.tag, meeting.tag], resumed)).toEqual([next, work.tag]);
  expect(remapShortcuts([meeting.tag], resumed)).toEqual([next]);
  const done = categoryBatch(resumed.map(original => ({ ...original, original }))).rules!;
  expect(done[0].id).toBe(staged[0].id);
  expect(done[0].pendingTags).toBeUndefined();
  expect(activityColor("#meeting", done)).toBeUndefined();
  expect(activityColor(next, done)?.tag).toBe(next);
  expect(() => stageCategories([old[1], old[0]], old)).toThrow("still in use");
});

it("keeps active selections by identity after a move and resolves a former group to its direct category", () => {
  const a = { tag: work.tag, id: "a", color: "#345678" }, b = { ...a, id: "b", tag: calls.tag };
  const next = { ...b, tag: "#time/calls" };
  expect(remapFilter(b.tag, [a, b], [a, next])).toBe(next.tag);
  expect(remapFilter(a.tag + "/*", [a, b], [a, next])).toBe(a.tag);
  expect(remapFilter(b.tag, [a, b], [a])).toBeUndefined();
});
