import { renderTaskTitle } from "./task-links";
import type { App } from "obsidian";

export interface LinkQuery { start: number; end: number; query: string }
/** Complete only the wiki link at the caret; leave surrounding task text intact. */
export function linkQuery(value: string, caret: number): LinkQuery | null {
  const before = value.slice(0, caret), start = before.lastIndexOf("[[");
  if (start < 0) return null;
  const query = before.slice(start + 2);
  if (/[[\]\n|#]/.test(query)) return null;
  const tail = value.slice(caret), close = tail.indexOf("]]");
  const end = close >= 0 && !/[[\]\n]/.test(tail.slice(0, close)) ? caret + close + 2 : caret;
  return { start, end, query };
}
export function completeLink(value: string, query: LinkQuery, path: string) {
  const link = `[[${path.replace(/\.md$/i, "")}]]`;
  return { value: value.slice(0, query.start) + link + value.slice(query.end), caret: query.start + link.length };
}
let sequence = 0;
/** A dialog-local suggestion list, compatible with the plugin's minimum Obsidian version. */
export class NoteLinkSuggest {
  private list: HTMLElement;
  private preview?: HTMLElement;

  /** Keep native editing, selection and IME behavior. Only the resting label is projected. */
  refreshLabel() {
    const { input } = this;
    if (!input.value.includes("[[") || !input.value.includes("]]") || !input.parentElement) {
      this.edit();
      return;
    }
    if (!this.preview) return;
    this.preview.empty();
    renderTaskTitle(this.preview, input.value, (target, newLeaf) => {
      void this.app.workspace.openLinkText(target, this.source(), newLeaf);
    });
    const linked = !!this.preview.querySelector("a");
    this.preview.hidden = !linked;
    input.classList.toggle("tasktime-show-label", linked);
  }

  private edit() {
    if (!this.preview) return;
    this.preview.hidden = true;
    this.input.classList.remove("tasktime-show-label");
  }
  private paths: string[] = [];
  private selected = 0;
  private query: LinkQuery | null = null;
  private removers: (() => void)[] = [];
  constructor(private app: App, private input: HTMLInputElement | HTMLTextAreaElement, private change: (value: string) => void, private source = () => "") {
    const doc = input.ownerDocument;
    this.list = doc.body.createDiv({ cls: "tasktime-note-suggest", attr: { id: `tasktime-note-suggest-${++sequence}`, role: "listbox", "aria-label": "Note suggestions" } });
    this.list.hidden = true;
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", this.list.id);
    const listen = (target: EventTarget, type: string, fn: EventListener) => {
      target.addEventListener(type, fn); this.removers.push(() => target.removeEventListener(type, fn));
    };
    // Wrap before focus so accepting a suggestion never detaches the active keyboard target.
    if (input.parentElement) {
      const wrap = doc.createElement("div");
      wrap.className = "tasktime-linked-field";
      input.before(wrap);
      wrap.appendChild(input);
      this.preview = wrap.createDiv({ cls: "tasktime-field-label" });
      this.refreshLabel();
    }
    listen(input, "pointerdown", () => this.edit());
    listen(input, "input", () => { this.edit(); this.update(); });
    listen(input, "click", () => this.update());
    listen(input, "keyup", event => { if (["ArrowLeft", "ArrowRight", "Home", "End"].includes((event as KeyboardEvent).key)) this.update(); });
    listen(input, "blur", () => {
      this.close();
      if (!this.preview || this.preview.hidden) this.refreshLabel();
    });
    listen(input, "keydown", event => {
      const e = event as KeyboardEvent;
      if (e.key !== "Tab" && e.key !== "Enter" && !e.metaKey && !e.ctrlKey) this.edit();
      if (this.list.hidden || e.isComposing) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); this.close(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); e.stopPropagation();
        this.selected = (this.selected + (e.key === "ArrowDown" ? 1 : -1) + this.paths.length) % this.paths.length;
        this.render();
      } else if ((e.key === "Enter" || e.key === "Tab") && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault(); e.stopPropagation(); this.choose(this.selected);
      }
    });
    const reposition = () => { if (!this.list.hidden) this.position(); };
    if (doc.defaultView) listen(doc.defaultView, "resize", reposition);
    const viewport = doc.defaultView?.visualViewport;
    if (viewport) {
      listen(viewport, "resize", reposition);
      listen(viewport, "scroll", reposition);
    }
  }
  private close() {
    this.list.hidden = true; this.query = null;
    this.input.setAttribute("aria-expanded", "false"); this.input.removeAttribute("aria-activedescendant");
  }
  private update() {
    this.query = this.input.selectionStart === this.input.selectionEnd ? linkQuery(this.input.value, this.input.selectionStart ?? 0) : null;
    if (!this.query) { this.close(); return; }
    const query = this.query.query.toLocaleLowerCase();
    this.paths = this.app.vault.getMarkdownFiles().map(file => file.path)
      .filter(path => path.toLocaleLowerCase().includes(query))
      .sort((a, b) => a.localeCompare(b)).slice(0, 30);
    if (!this.paths.length) { this.close(); return; }
    this.selected = 0; this.list.hidden = false; this.input.setAttribute("aria-expanded", "true");
    this.render();
  }
  private position() {
    const rect = this.input.getBoundingClientRect(), win = this.input.ownerDocument.defaultView;
    const height = win?.innerHeight ?? 800, width = win?.innerWidth ?? 1200;
    const listWidth = Math.min(Math.max(rect.width, 240), width - 16);
    const viewport = win?.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const below = top + (viewport?.height ?? height) - rect.bottom;
    const above = below < 160 && rect.top - top > below;
    this.list.style.left = `${Math.max(8, Math.min(rect.left, width - listWidth - 8))}px`;
    this.list.style.width = `${listWidth}px`;
    this.list.style.top = above ? "auto" : `${rect.bottom + 4}px`;
    this.list.style.bottom = above ? `${height - rect.top + 4}px` : "auto";
    this.list.style.maxHeight = `${Math.max(0, Math.min(240, (above ? rect.top - top : below) - 12))}px`;
  }
  private render() {
    this.list.empty();
    this.position();
    this.paths.forEach((path, index) => {
      const row = this.list.createDiv({ cls: `tasktime-note-suggestion${index === this.selected ? " is-selected" : ""}`,
        text: path.replace(/\.md$/i, ""), attr: { id: `${this.list.id}-${index}`, role: "option", "aria-selected": String(index === this.selected) } });
      row.onpointerdown = event => { event.preventDefault(); this.choose(index); };
      if (index === this.selected) this.input.setAttribute("aria-activedescendant", row.id);
    });
    this.list.children[this.selected]?.scrollIntoView({ block: "nearest" });
  }
  private choose(index: number) {
    if (!this.query || !this.paths[index]) return;
    const file = this.app.vault.getFileByPath(this.paths[index]);
    if (!file) { this.close(); return; }
    const target = this.app.metadataCache.fileToLinktext(file, this.source(), true);
    const result = completeLink(this.input.value, this.query, target);
    this.input.value = result.value; this.change(result.value);
    this.close(); this.input.focus(); this.input.setSelectionRange(result.caret, result.caret);
    this.refreshLabel();
  }
  destroy() {
    if (this.preview) {
      this.edit();
      this.preview.parentElement?.replaceWith(this.input);
      this.preview = undefined;
    }
    this.close(); this.removers.forEach(remove => remove()); this.list.remove();
    this.input.removeAttribute("aria-autocomplete"); this.input.removeAttribute("aria-controls"); this.input.removeAttribute("aria-expanded");
  }
}
