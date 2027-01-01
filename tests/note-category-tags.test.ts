import { expect, it, vi } from "vitest";
import { configuration } from "../src/core/config";
import { noteTagLines } from "../src/ui/note-category-tags";

vi.mock("obsidian", () => ({}));

const settings = {
  noteHeading: "TaskTime",
  activityColorsEnabled: true,
  hideCategoryTagsInNotes: true,
  activityColors: [{ tag: "#task/work", color: "#123456" }, { tag: "#task/work/call", color: "#234567" }],
};

it("only hides category tokens on named entries when enabled", () => {
  const text = [
    "## TaskTime",
    "- [ ] 09:00 - 10:00 Plan #TASK/work #other",
    "- 10:00 - 10:30 Call #task/work/call",
    "    - Child #task/work",
    "Outside #task/work",
    "- [ ] #task/work ^id",
    "- [ ] Read `#task/work` [[Example #task/work]] #task/workout",
    "- [ ] Later #task/work",
    "```",
    "- [ ] Code #task/work",
    "```",
  ].join("\n");
  const matches = noteTagLines(text, settings);
  expect([...matches.keys()]).toEqual([1, 2, 7]);
  expect(matches.get(1)?.map(token => token[0])).toEqual(["#TASK/work"]);
  expect(configuration({}).hideCategoryTagsInNotes).toBe(false);
  expect(noteTagLines(text, { ...settings, hideCategoryTagsInNotes: false }).size).toBe(0);
  expect(noteTagLines(text, { ...settings, activityColorsEnabled: false }).size).toBe(0);
});
