import { EditorState } from "@codemirror/state";
import { editorLivePreviewField } from "obsidian";
import { expect, it, vi } from "vitest";
import { repeatDecorations } from "../src/ui/repeat-preview";

vi.mock("obsidian", async () => {
  const { StateField } = await import("@codemirror/state");
  return { editorLivePreviewField: StateField.define({ create: () => false, update: value => value }) };
});

const marker = " <!-- tasktime:repeat=hsi-meeting;date=2026-12-22 -->";
const event = "- 09:00 - 10:00 [[Meeting]] #work";
function hidden(doc: string, live = true) {
  const state = EditorState.create({ doc, extensions: [editorLivePreviewField.init(() => live)] });
  const decorations = repeatDecorations({ state, visibleRanges: [{ from: 0, to: doc.length }] });
  const spans: string[] = [];
  decorations.between(0, doc.length, (from, to) => { spans.push(doc.slice(from, to)); });
  expect(state.doc.toString()).toBe(doc);
  return spans;
}

it("hides just the repeat suffix on events and tasks, preserving block IDs", () => {
  const doc = [event + marker + " ^meeting", "- [x] Done" + marker, "- [ ] 12:00 - 13:00 Lunch" + marker].join("\n");
  expect(hidden(doc)).toEqual([marker, marker, marker]);
  expect(hidden(doc, false)).toEqual([]);
});

it("leaves code, prose, ordinary comments and ambiguous metadata alone", () => {
  expect(hidden(["~~~md", event + marker, "~~~", "Example" + marker, event + " <!-- ordinary -->",
    event + marker + marker, event + marker.replace("12-22", "02-31")].join("\n"))).toEqual([]);
});
