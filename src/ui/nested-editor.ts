import { confirmAction } from "./confirm-action";
import type { App } from "obsidian";
import { editorIndent } from "../integrations/indentation";
import { fencedLines } from "../notes/note";
import { NoteLinkSuggest } from "./note-link-suggest";
import { scrollDragPane } from "./calendar/all-day-drag";
const editorIndentDefaults = { unit: "    ", width: 4 };
export interface NestedRow { indent: string; marker: string; checked?: boolean; text: string; raw: string; tail: string[]; dirty?: boolean }
export class NestedDraft {
  prefix: string[] = [];
  rows: NestedRow[] = [];
  constructor(text: string, private readonly indentStyle = editorIndentDefaults) {
    if (!text) return;
    const lines = text.split("\n"), fenced = fencedLines(lines.map(line => line.trimStart()));
    lines.forEach((line, i) => {
      const m = !fenced.has(i) && line.match(/^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s*)?(.*)$/);
      if (m) this.rows.push({ indent: m[1], marker: m[2], checked: m[3] === undefined ? undefined : m[3].toLowerCase() === "x", text: m[4], raw: line, tail: [] });
      else (this.rows[this.rows.length - 1]?.tail ?? this.prefix).push(line);
    });
  }
  depth(i: number) { return this.rows[i].indent.replace(/\t/g, " ".repeat(this.indentStyle.width)).length; }
  end(i: number) { let end = i + 1; while (end < this.rows.length && this.depth(end) > this.depth(i)) end++; return end; }
  text() { return [...this.prefix, ...this.rows.flatMap(row => [row.dirty ? `${row.indent}${row.marker} ${row.checked === undefined ? "" : `[${row.checked ? "x" : " "}] `}${row.text}` : row.raw, ...row.tail])].join("\n"); }
  private shift(from: number, to: number, target: string) {
    const prefix = this.rows[from].indent;
    if (prefix === target) return;
    const rebase = (line: string) => line.startsWith(prefix) ? target + line.slice(prefix.length) : line;
    for (let i = from; i < to; i++) {
      const row = this.rows[i];
      row.indent = rebase(row.indent);
      row.tail = row.tail.map(line => line.trim() ? rebase(line) : line);
      row.dirty = true;
    }
  }
  sibling(i: number, direction: number) {
    if (direction > 0) { const next = this.end(i); return next < this.rows.length && this.depth(next) === this.depth(i) ? next : -1; }
    for (let n = i - 1; n >= 0; n--) { if (this.depth(n) < this.depth(i)) return -1; if (this.depth(n) === this.depth(i)) return n; }
    return -1;
  }
  move(from: number, target: number, after = false): boolean {
    if (!this.rows[from] || !this.rows[target]) return false;
    const end = this.end(from);
    if (target >= from && target < end) return false;
    let at = after ? this.end(target) : target;
    this.shift(from, end, this.rows[target].indent);
    const group = this.rows.splice(from, end - from);
    if (at > from) at -= group.length;
    this.rows.splice(at, 0, ...group); return true;
  }
  split(i: number, start: number, end = start): number {
    const row = this.rows[i], at = this.end(i);
    const tail = row.text.slice(end);
    row.text = row.text.slice(0, start); row.dirty = true;
    const numbered = row.marker.match(/^(\d+)([.)])$/);
    this.rows.splice(at, 0, { indent: row.indent, marker: numbered ? `${Number(numbered[1]) + 1}${numbered[2]}` : row.marker,
      checked: row.checked === undefined ? undefined : false, text: tail, raw: "", tail: [], dirty: true });
    return at;
  }
  indent(i: number, out = false) {
    const depth = this.depth(i);
    let target: string;
    if (out) {
      let parent = i - 1;
      while (parent >= 0 && this.depth(parent) >= depth) parent--;
      target = parent < 0 ? "" : this.rows[parent].indent;
    } else {
      const previous = this.sibling(i, -1);
      if (previous < 0) return false;
      // Align with existing children when indenting under a legacy sibling.
      target = previous + 1 < i ? this.rows[previous + 1].indent : this.rows[previous].indent + this.indentStyle.unit;
    }
    if (target === this.rows[i].indent) return false;
    this.shift(i, this.end(i), target); return true;
  }
}
/** Draft-only editor. Persisting the parent remains the modal's guarded Save operation. */
export class NestedEditor {
  private model: NestedDraft;
  private suggestions: NoteLinkSuggest[] = [];
  private undo: string[] = [];
  private cancelDrag?: () => void;
  private disposed = false;
  constructor(private app: App, private host: HTMLElement, text: string, private changed: (text: string) => void) {
    this.model = new NestedDraft(text, editorIndent(this.app.vault)); this.render();
  }
  get itemCount() { return this.model.rows.length; }
  private commit() { this.changed(this.model.text()); }
  private action(fn: () => void) { this.undo.push(this.model.text()); fn(); this.commit(); this.render(); }
  private render(focus = -1) {
    this.cancelDrag?.();
    this.suggestions.forEach(s => s.destroy()); this.suggestions = []; this.host.empty();
    const toolbar = this.host.createDiv({ cls: "tasktime-nested-toolbar" });
    for (const [label, checked] of [["+ Subtask", false], ["+ Bullet", undefined]] as const) {
      toolbar.createEl("button", { text: label }).onclick = () => {
        this.undo.push(this.model.text());
        this.model.rows.push({ indent: "", marker: "-", checked, text: "", raw: "", tail: [], dirty: true });
        this.commit(); this.render(this.model.rows.length - 1);
      };
    }
    const undo = toolbar.createEl("button", { text: "Undo", attr: { "aria-label": "Undo list change" } });
    undo.disabled = !this.undo.length;
    undo.onclick = () => { const text = this.undo.pop(); if (text !== undefined) { this.model = new NestedDraft(text, editorIndent(this.app.vault)); this.commit(); this.render(); } };
    if (this.model.prefix.length || this.model.rows.some(row => row.tail.some(line => line.trim()))) this.host.createDiv({ cls: "tasktime-hint", text: "Additional note content is preserved with its item. Edit that content in the note." });
    const list = this.host.createDiv({ cls: "tasktime-nested-rows" });
    if (!this.model.rows.length) list.createDiv({ cls: "tasktime-hint", text: "Add a subtask or bullet to get started." });
    this.model.rows.forEach((row, i) => {
      const el = list.createDiv({ cls: "tasktime-nested-row", attr: { "data-row": String(i) } });
      el.style.paddingInlineStart = `${Math.min(this.model.depth(i) * 6, 72)}px`;
      const grip = el.createEl("button", { text: "⠿", cls: "tasktime-nested-grip", attr: { "aria-label": `Drag item ${i + 1} to reorder`, title: "Drag to reorder with nested items" } });
      this.bindDrag(grip, list, i);
      if (row.checked !== undefined) {
        const check = el.createEl("input", { attr: { type: "checkbox", "aria-label": `Complete item ${i + 1}` } }); check.checked = row.checked;
        check.onchange = () => { this.undo.push(this.model.text()); undo.disabled = false; row.checked = check.checked; row.dirty = true; this.commit(); };
      } else el.createSpan({ cls: "tasktime-nested-bullet", text: /^\d/.test(row.marker) ? row.marker : "•" });
      const input = el.createEl("input", { cls: "tasktime-nested-text", attr: { type: "text", "aria-label": `Item ${i + 1}`, placeholder: row.checked === undefined ? "Bullet text" : "Subtask" } });
      input.value = row.text;
      let edited = false;
      const change = (value: string) => { if (!edited) { this.undo.push(this.model.text()); undo.disabled = false; edited = true; } row.text = value; row.dirty = true; this.commit(); };
      input.oninput = () => change(input.value);
      this.suggestions.push(new NoteLinkSuggest(this.app, input, change));
      input.addEventListener("keydown", event => {
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "Tab") {
          const before = this.model.text();
          if (!this.model.indent(i, event.shiftKey)) return;
          event.preventDefault(); event.stopPropagation();
          const start = input.selectionStart, end = input.selectionEnd;
          this.undo.push(before);
          this.commit(); this.render(i);
          this.host.querySelectorAll<HTMLInputElement>(".tasktime-nested-text")[i]?.setSelectionRange(start, end);
          return;
        }
        if (event.key !== "Enter" || event.shiftKey) return;
        event.preventDefault(); event.stopPropagation();
        this.undo.push(this.model.text());
        const next = this.model.split(i, input.selectionStart ?? row.text.length, input.selectionEnd ?? row.text.length);
        this.commit(); this.render(next);
        const field = this.host.querySelector<HTMLInputElement>(`[data-row="${next}"] .tasktime-nested-text`);
        field?.setSelectionRange(0, 0);
      });
      const actions = el.createDiv({ cls: "tasktime-nested-row-actions" });
      const button = (label: string, symbol: string, fn: () => void, disabled = false) => {
        const b = actions.createEl("button", { text: symbol, attr: { "aria-label": `${label} item ${i + 1}`, title: label } }); b.disabled = disabled; b.onclick = fn;
      };
      const previous = this.model.sibling(i, -1), next = this.model.sibling(i, 1);
      button("Move up", "↑", () => this.action(() => { this.model.move(i, previous); }), previous < 0);
      button("Move down", "↓", () => this.action(() => { this.model.move(i, next, true); }), next < 0);
      button("Indent", "→", () => this.action(() => { this.model.indent(i); }), previous < 0);
      button("Outdent", "←", () => this.action(() => { this.model.indent(i, true); }), !this.model.depth(i));
      button(row.checked === undefined ? "Make subtask" : "Make bullet", row.checked === undefined ? "☑" : "•", () => this.action(() => { row.checked = row.checked === undefined ? false : undefined; row.dirty = true; }));
      button("Remove", "×", () => {
        void this.removeRow(row);
      });
      if (i === focus) input.focus();
    });
  }
  private async removeRow(row: NestedRow) {
    let index = this.model.rows.indexOf(row);
    if (index < 0 || this.disposed) return;
    if (this.model.end(index) > index + 1 || row.tail.some(line => line.trim())) {
      if (!await confirmAction(this.app, "Remove item?", "Remove this item and its nested items and details?", "Remove")) return;
    }
    // The draft may have changed or closed while the confirmation was open.
    index = this.model.rows.indexOf(row);
    if (index < 0 || this.disposed) return;
    this.action(() => { this.model.rows.splice(index, this.model.end(index) - index); });
  }
  private bindDrag(grip: HTMLElement, list: HTMLElement, from: number) {
    grip.onpointerdown = down => {
      if (down.button !== 0) return;
      down.preventDefault(); this.cancelDrag?.();
      const doc = grip.ownerDocument; let target = -1, after = false, highlight: HTMLElement | null = null;
      let point = down, frame: number | undefined;
      const update = () => {
        highlight?.classList.remove("drop-before", "drop-after"); highlight = null; target = -1;
        const row = doc.elementFromPoint(point.clientX, point.clientY)?.closest<HTMLElement>(".tasktime-nested-row");
        if (!row || !list.contains(row)) return;
        const index = Number(row.dataset.row);
        if (index >= from && index < this.model.end(from)) return;
        target = index; const rect = row.getBoundingClientRect(); after = point.clientY > rect.top + rect.height / 2;
        highlight = row; row.classList.add(after ? "drop-after" : "drop-before");
      };
      const tick = () => { scrollDragPane(doc.elementFromPoint(point.clientX, point.clientY), point.clientY); update(); frame = doc.defaultView?.requestAnimationFrame(tick); };
      const move = (e: PointerEvent) => { if (e.pointerId !== down.pointerId) return; e.preventDefault(); point = e; update(); if (frame === undefined) frame = doc.defaultView?.requestAnimationFrame(tick); };
      const cleanup = () => {
        if (frame !== undefined) doc.defaultView?.cancelAnimationFrame(frame);
        highlight?.classList.remove("drop-before", "drop-after");
        doc.removeEventListener("pointermove", move); doc.removeEventListener("pointerup", up); doc.removeEventListener("pointercancel", cancel); doc.removeEventListener("keydown", key); doc.defaultView?.removeEventListener("blur", abort);
        this.cancelDrag = undefined;
      };
      const up = (e: PointerEvent) => { if (e.pointerId !== down.pointerId) return; point = e; update(); cleanup(); if (target >= 0) this.action(() => { this.model.move(from, target, after); }); };
      const abort = () => cleanup();
      const cancel = (e: PointerEvent) => { if (e.pointerId === down.pointerId) cleanup(); };
      const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); cleanup(); } };
      this.cancelDrag = cleanup;
      doc.addEventListener("pointermove", move, { passive: false }); doc.addEventListener("pointerup", up); doc.addEventListener("pointercancel", cancel); doc.addEventListener("keydown", key); doc.defaultView?.addEventListener("blur", abort);
    };
  }
  destroy() { this.disposed = true; this.cancelDrag?.(); this.suggestions.forEach(s => s.destroy()); }
}
