import { Decoration, ViewPlugin, type EditorView, type ViewUpdate } from "@codemirror/view";
import { editorLivePreviewField } from "obsidian";
import { fencedLines, parseNoteBlock } from "../notes/note";
import { repeatLink } from "../notes/repeat-link";

const hidden = Decoration.replace({});

export function repeatDecorations(view: Pick<EditorView, "state" | "visibleRanges">) {
  const { state } = view;
  if (!state.field(editorLivePreviewField, false)) return Decoration.none;
  const { doc } = state;
  const ranges = [];
  let fenced: Set<number> | undefined;
  let last = 0;
  for (const { from, to } of view.visibleRanges) {
    const end = doc.lineAt(to).number;
    for (let n = Math.max(last + 1, doc.lineAt(from).number); n <= end; n++) {
      const line = doc.line(n);
      const text = line.text;
      if (!repeatLink(text) || /^\s/.test(text)) continue;
      if (!parseNoteBlock(text) && !/^(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s+/.test(text)) continue;
      // Only inspect fence boundaries when a visible entry actually has a marker.
      fenced ??= fencedLines(doc.toString().split("\n"));
      if (fenced.has(n - 1)) continue;
      const start = text.indexOf("<!-- tasktime:repeat=");
      ranges.push(hidden.range(line.from + start - 1, line.from + text.indexOf("-->", start) + 3));
    }
    last = end;
  }
  return Decoration.set(ranges);
}

export const repeatPreview = ViewPlugin.fromClass(class {
  decorations;
  constructor(view: EditorView) { this.decorations = repeatDecorations(view); }
  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged ||
        update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false)) {
      this.decorations = repeatDecorations(update.view);
    }
  }
}, { decorations: plugin => plugin.decorations });
