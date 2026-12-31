import { editorIndent } from "../src/integrations/indentation";
import { nestedDraft, nestedLines } from "../src/notes/children";
import { expect, it } from "vitest";
import { NestedDraft } from "../src/ui/nested-editor";
it("round trips untouched Markdown including numbering, tabs, blank lines, and fenced examples", () => {
  const text = "Intro\n- [X] First\n  details\n  ```md\n  - [ ] Example\n  ```\n\t+ Child\n\n1. Second";
  const draft = new NestedDraft(text);
  expect(draft.rows.map(row => row.text)).toEqual(["First", "Child", "Second"]);
  expect(draft.text()).toBe(text);
  draft.rows[0].text = "Updated [[Project]]"; draft.rows[0].dirty = true;
  expect(draft.text()).toContain("- [x] Updated [[Project]]\n  details\n  ```md\n  - [ ] Example\n  ```");
});
it("reorders complete subtrees and their attached details", () => {
  const draft = new NestedDraft("- [ ] Parent\n  - Child\n    continuation\n- Other\n- Last");
  expect(draft.move(0, 2, true)).toBe(true);
  expect(draft.text()).toBe("- Other\n- [ ] Parent\n  - Child\n    continuation\n- Last");
  expect(draft.move(1, 2)).toBe(false);
  expect(draft.move(3, 0)).toBe(true);
  expect(draft.rows.map(row => row.text)).toEqual(["Last", "Other", "Parent", "Child"]);
});
it("adjusts the dragged subtree's indentation to its destination", () => {
  const draft = new NestedDraft("- First\n  - Nested\n- Second\n  - Detail");
  draft.move(2, 1, true);
  expect(draft.text()).toBe("- First\n  - Nested\n  - Second\n    - Detail");
  expect(draft.indent(2, true)).toBe(true);
  expect(draft.text()).toBe("- First\n  - Nested\n- Second\n  - Detail");
});
it("finds sibling moves without detaching children and can indent a whole group", () => {
  const draft = new NestedDraft("- First\n  - Child\n- Second\n  - Detail");
  expect(draft.sibling(0, 1)).toBe(2); expect(draft.sibling(2, -1)).toBe(0);
  expect(draft.sibling(1, -1)).toBe(-1); expect(draft.sibling(1, 1)).toBe(-1);
  expect(draft.indent(0)).toBe(false);
  draft.indent(2);
  expect(draft.depth(3) - draft.depth(2)).toBe(2);
});
it("Enter splits text into an unchecked sibling after existing children", () => {
  const draft = new NestedDraft("- [x] First second\n  - Child\n- Last");
  expect(draft.split(0, 6)).toBe(2);
  expect(draft.text()).toBe("- [x] First \n  - Child\n- [ ] second\n- Last");
});
it("Enter preserves bullet nesting and removes a selected range while splitting", () => {
  const draft = new NestedDraft("- Parent\n  * abcDEFghi");
  expect(draft.split(1, 3, 6)).toBe(2);
  expect(draft.text()).toBe("- Parent\n  * abc\n  * ghi");
  const numbered = new NestedDraft("2. Two"); numbered.split(0, 3);
  expect(numbered.text()).toBe("2. Two\n3. ");
});

it("uses four spaces for new levels and outdents to the actual parent", () => {
  const draft = new NestedDraft("- List\n- here\n- More");
  draft.indent(1);
  draft.indent(2);
  draft.indent(2);
  expect(draft.text()).toBe("- List\n    - here\n        - More");
  draft.indent(2, true);
  expect(draft.text()).toBe("- List\n    - here\n    - More");
});

it.each([[true, 4, "\t"], [false, 4, "    "], [false, 2, "  "], [false, 3, "   "]] as const)(
  "uses Obsidian indentation for new lists and their subtrees (tabs %s, width %i)", (tabs, width, unit) => {
    const style = editorIndent({ getConfig: (key: string) => key === "useTab" ? tabs : width } as never);
    const draft = new NestedDraft("- [ ] List\n- here\n- Detail\n- End", style);
    draft.indent(2);
    draft.indent(1);
    expect(draft.depth(2)).toBe(width * 2);
    const lines = nestedLines(draft.text(), [], style.unit);
    expect(lines).toEqual([unit + "- [ ] List", unit.repeat(2) + "- here", unit.repeat(3) + "- Detail", unit + "- End"]);
    expect(nestedDraft(["- Task", ...lines])).toBe(draft.text());
    draft.indent(1, true);
    expect(draft.text()).toBe("- [ ] List\n- here\n" + unit + "- Detail\n- End");
  });
