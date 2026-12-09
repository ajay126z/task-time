import type { Activity, TaskPriority } from "../core/types";
import { DEFAULT_PRIORITY_TAGS, displayTaskName, priorityFromTags } from "../domain/priority";
let activeClose: (() => void) | undefined;
let nextId = 0;
/** A read-only popup that never intercepts task dragging or note links. */
export function bindTaskTooltip(host: Element, task: Activity, time: string, tags = DEFAULT_PRIORITY_TAGS as Record<TaskPriority, string>) {
  let close: (() => void) | undefined;
  const hide = () => close?.();
  const show = () => {
    activeClose?.();
    const doc = host.ownerDocument, win = doc.defaultView;
    if (!win || !host.isConnected) return;
    const popup = doc.createElement("div"); popup.className = "tasktime-task-tooltip";
    popup.id = `tasktime-task-tooltip-${++nextId}`; popup.setAttribute("role", "tooltip");
    const add = (cls: string, text: string) => { const el = doc.createElement("div"); el.className = cls; el.textContent = text; popup.appendChild(el); return el; };
    add("tasktime-tooltip-name", displayTaskName(task.name, tags));
    add("tasktime-tooltip-time", time);
    const priority = priorityFromTags(task.name, tags);
    add("tasktime-tooltip-meta", `${priority ? `${priority[0].toUpperCase()}${priority.slice(1)} priority · ` : ""}${task.done ? "Completed" : "Not completed"}`);
    for (const item of (task.children ?? []).slice(0, 10)) {
      const row = add("tasktime-tooltip-child", `${item.checked === undefined ? "•" : item.checked ? "☑" : "☐"} ${item.text}`);
      row.style.paddingInlineStart = `${item.depth * 12}px`;
    }
    if ((task.children?.length ?? 0) > 10) add("tasktime-tooltip-meta", `${task.children!.length - 10} more items · Open the task to see all`);
    doc.body.appendChild(popup); host.setAttribute("aria-describedby", popup.id);
    const r = host.getBoundingClientRect(), p = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(8, Math.min(r.left, win.innerWidth - p.width - 8))}px`;
    popup.style.top = `${Math.max(8, r.bottom + p.height + 16 < win.innerHeight ? r.bottom + 8 : r.top - p.height - 8)}px`;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    const observer = new win.MutationObserver(() => { if (!host.isConnected) hide(); });
    close = () => {
      popup.remove(); host.removeAttribute("aria-describedby"); observer.disconnect();
      doc.removeEventListener("scroll", hide, true); doc.removeEventListener("keydown", key); win.removeEventListener("blur", hide); win.removeEventListener("resize", hide);
      if (activeClose === close) activeClose = undefined; close = undefined;
    };
    activeClose = close; observer.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("scroll", hide, true); doc.addEventListener("keydown", key); win.addEventListener("blur", hide); win.addEventListener("resize", hide);
  };
  host.addEventListener("mouseenter", show); host.addEventListener("focus", show);
  host.addEventListener("mouseleave", hide); host.addEventListener("blur", hide); host.addEventListener("pointerdown", hide);
}
export function taskIsPast(task: Activity, pastDay: boolean, now: number | null): boolean {
  return !task.allDay && (pastDay || (now !== null && task.start + task.duration <= now));
}
