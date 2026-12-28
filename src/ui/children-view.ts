import type { ChildItem } from "../notes/children";
import { renderTaskTitle } from "./task-links";
import type { OpenTaskLink } from "./task-links";

export function checklistProgress(items: ChildItem[]) {
  const checks = items.filter(item => item.checked !== undefined);
  return { done: checks.filter(item => item.checked).length, total: checks.length };
}

/** Compact, scrollable in calendar blocks; fully expanded in task lists. */
export function drawChildItems(parent: HTMLElement, items: ChildItem[] | undefined,
  toggle: ((line: number, done: boolean) => Promise<boolean>) | undefined, open?: OpenTaskLink, disclosure?: { collapsed: boolean; onChange(collapsed: boolean): void }): void {
  if (!items?.length) return;
  const list = parent.createEl("ul", { cls: "tasktime-children", attr: { "aria-label": "Task checklist and notes", tabindex: "0" } });
  let collapsed = disclosure?.collapsed ?? false;
  const control = list.createEl("li", { cls: "tasktime-children-control" });
  const button = control.createEl("button", { cls: "tasktime-children-toggle", attr: { type: "button" } });
  const { done, total } = checklistProgress(items);
  const summary = total ? "Checklist " + done + "/" + total : "Notes · " + items.length;
  if (total) {
    list.setAttribute("aria-label", "Checklist: " + done + " of " + total + " complete");
    button.style.setProperty("--tt-progress", (100 * done / total) + "%");
    button.classList.add("has-progress");
  }
  const update = () => {
    list.classList.toggle("is-collapsed", collapsed);
    button.textContent = `${collapsed ? "▸" : "▾"} ${summary}`;
    button.setAttribute("aria-expanded", String(!collapsed));
  };
  update();
  button.onclick = (event) => { event.stopPropagation(); collapsed = !collapsed; disclosure?.onChange(collapsed); update(); };
  list.addEventListener("pointerdown", (event) => event.stopPropagation());
  list.addEventListener("click", (event) => event.stopPropagation());
  list.addEventListener("keydown", (event) => event.stopPropagation());
  for (const item of items) {
    const row = list.createEl("li", { cls: item.checked ? "tasktime-child is-done" : "tasktime-child" });
    row.style.paddingInlineStart = `${item.depth * 12}px`;
    if (item.checked !== undefined) {
      const check = row.createEl("input", { attr: { type: "checkbox", "aria-label": item.text || "Checklist item" } });
      check.checked = item.checked;
      check.disabled = !toggle;
      check.onchange = async () => {
        const done = check.checked;
        check.disabled = true;
        try { if (!await toggle?.(item.line, done)) check.checked = item.checked!; }
        catch { check.checked = item.checked!; }
        finally { check.disabled = !toggle; }
      };
    } else row.createSpan({ cls: "tasktime-child-marker", text: /^\d/.test(item.marker) ? item.marker : "•", attr: { "aria-hidden": "true" } });
    renderTaskTitle(row.createSpan({ cls: "tasktime-child-text" }), item.text, open);
  }
}
