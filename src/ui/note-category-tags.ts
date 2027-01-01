import { Decoration, ViewPlugin, type DecorationSet, type EditorView, type ViewUpdate } from "@codemirror/view";
import { editorLivePreviewField, MarkdownView } from "obsidian";
import { tagTokens } from "../domain/activity-colors";
import type TaskTimePlugin from "../main";
import type { TaskTimeData } from "../core/types";
import { readAllEntries } from "../notes/note-store";

type Settings = Pick<TaskTimeData, "noteHeading" | "activityColors" | "activityColorsEnabled" | "hideCategoryTagsInNotes">;

export function noteTagLines(text: string, data: Settings) {
  const lines = new Map<number, RegExpMatchArray[]>();
  if (!data.hideCategoryTagsInNotes || !data.activityColorsEnabled || !text.includes("#")) return lines;
  const tags = new Set(data.activityColors.flatMap(rule => [rule.tag, ...rule.pendingTags ?? []]).map(tag => tag.toLowerCase()));
  for (const entry of readAllEntries(text, data.noteHeading)) {
    const matches = tagTokens(entry.raw[0]).filter(match => tags.has(match[0].toLowerCase()));
    if (!matches.length) continue;
    // Keep the title readable if the category itself is the only name.
    const title = entry.name.split(/\s+/).filter(word => !tags.has(word.toLowerCase()) && !/^\^[\w-]+$/.test(word));
    if (title.length) lines.set(entry.line, matches);
  }
  return lines;
}

function liveTags(data: Settings) {
  const hidden = Decoration.replace({});
  return ViewPlugin.fromClass(class {
    decorations: DecorationSet = Decoration.none;
    private lines = new Map<number, RegExpMatchArray[]>();
    constructor(view: EditorView) { this.draw(view, true); }
    update(update: ViewUpdate) {
      const modeChanged = update.startState.field(editorLivePreviewField, false) !== update.state.field(editorLivePreviewField, false);
      if (modeChanged || update.docChanged || update.selectionSet || update.viewportChanged)
        this.draw(update.view, modeChanged || update.docChanged);
    }
    draw(view: EditorView, read: boolean) {
      const { state } = view;
      if (!state.field(editorLivePreviewField, false)) {
        this.decorations = Decoration.none;
        return;
      }
      if (read) this.lines = noteTagLines(state.doc.toString(), data);
      const ranges = [];
      const first = state.doc.lineAt(view.viewport.from).number;
      const last = state.doc.lineAt(view.viewport.to).number;
      for (let n = first; n <= last; n++) {
        const tags = this.lines.get(n - 1);
        if (!tags) continue;
        const line = state.doc.line(n);
        if (state.selection.ranges.some(range => range.from <= line.to && range.to >= line.from)) continue;
        for (const match of tags) {
          const start = line.from + match.index!;
          ranges.push(hidden.range(start, start + match[0].length));
        }
      }
      this.decorations = Decoration.set(ranges);
    }
  }, { decorations: plugin => plugin.decorations });
}

export class NoteCategoryTags {
  private extensions: ReturnType<typeof liveTags>[] = [];
  private signature = "";
  private last?: { text: string; lines: ReturnType<typeof noteTagLines> };

  constructor(private plugin: TaskTimePlugin) {
    this.refresh(true);
    plugin.registerEditorExtension(this.extensions);
    plugin.registerMarkdownPostProcessor((el, ctx) => {
      if (!this.signature || !el.querySelector("li a.tag")) return;
      const section = ctx.getSectionInfo(el);
      if (!section) return;
      if (this.last?.text !== section.text) this.last = { text: section.text, lines: noteTagLines(section.text, plugin.data) };
      for (const tag of Array.from(el.querySelectorAll<HTMLElement>("li a.tag"))) {
        const offset = tag.closest("li")?.getAttribute("data-line");
        if (offset == null) continue;
        const matches = this.last.lines.get(section.lineStart + Number(offset));
        if (matches?.some(match => match[0].toLowerCase() === tag.textContent?.toLowerCase())) tag.addClass("tasktime-hidden-note-tag");
      }
    });
  }

  refresh(initial = false) {
    const data = this.plugin.data;
    const signature = data.hideCategoryTagsInNotes && data.activityColorsEnabled
      ? JSON.stringify([data.noteHeading, data.activityColors.map(rule => [rule.tag, rule.pendingTags])]) : "";
    if (signature === this.signature) return;
    this.signature = signature;
    this.last = undefined;
    this.extensions.splice(0, this.extensions.length, ...signature ? [liveTags(data)] : []);
    if (initial) return;
    const { workspace } = this.plugin.app;
    workspace.updateOptions();
    for (const leaf of workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof MarkdownView && leaf.view.getMode() === "preview") leaf.view.previewMode.rerender(true);
    }
  }
}
