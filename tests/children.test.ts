import { checklistProgress } from "../src/ui/children-view";
import { expect, it } from "vitest";
import { nestedDraft, nestedLines, readChildItems, toggleChild } from "../src/notes/children";
import { readEntries } from "../src/notes/note-store";
it("reads mixed bullet/checklist hierarchies without turning children into calendar tasks", () => {
  const raw = ["- [ ] 16:20 - 17:50 Parent #priority/medium", "  - [ ] First", "    * [X] Nested [[Note]]", "  + Plain bullet", "  1. Numbered", "    continuation text", "  - [ ] 18:00 - 19:00 Child with a time"];
  expect(checklistProgress(readChildItems(raw))).toEqual({ done: 1, total: 3 });
  expect(readChildItems(raw)).toEqual([
    { line: 1, text: "First", depth: 0, marker: "-", checked: false },
    { line: 2, text: "Nested [[Note]]", depth: 1, marker: "*", checked: true },
    { line: 3, text: "Plain bullet", depth: 0, marker: "+" },
    { line: 4, text: "Numbered", depth: 0, marker: "1." },
    { line: 6, text: "18:00 - 19:00 Child with a time", depth: 0, marker: "-", checked: false },
  ]);
  const entries = readEntries("## TaskTime\n" + raw.join("\n"), "TaskTime");
  expect(entries).toHaveLength(1); expect(entries[0].children).toHaveLength(5);
});
it("ignores fenced examples and changes only a selected checkbox marker", () => {
  const raw = ["- [ ] 09:00 - 10:00 Parent", "  ```md", "  - [ ] Example", "  ```", "\t- [ ] Real 📅 2026-12-07", "  - Bullet"];
  expect(readChildItems(raw).map((item) => item.text)).toEqual(["Real 📅 2026-12-07", "Bullet"]);
  expect(toggleChild(raw, 4, true)).toEqual(raw.map((line, i) => i === 4 ? "\t- [x] Real 📅 2026-12-07" : line));
  expect(() => toggleChild(raw, 2, true)).toThrow("changed");
  expect(() => toggleChild(raw, 5, true)).toThrow("changed");
});

it("indents dialog details inside the parent and preserves deeper nesting", () => {
  const draft = "- [ ] First\n  - Nested\n- [x] Done\n\nNotes\n";
  expect(nestedLines(draft)).toEqual(["    - [ ] First", "      - Nested", "    - [x] Done", "", "    Notes"]);
  expect(nestedLines(" \n")).toEqual([]);
  expect(nestedLines("- One\r\n- Two")).toEqual(["    - One", "    - Two"]);
  expect(nestedDraft(["- [ ] Parent", "  - First", "    - Nested", "\t- Tab item"])).toBe("- First\n  - Nested\n- Tab item");
});

it("round trips four-space, legacy and tabbed children without drifting", () => {
  for (const indent of ["    ", "  ", "\t"]) {
    const raw = ["- [ ] Task", indent + "- List", indent + indent + "- here", indent + "- End"];
    expect(nestedDraft(raw)).toBe("- List\n" + indent + "- here\n- End");
    expect(nestedLines(nestedDraft(raw), raw)).toEqual(raw.slice(1));
  }
});
