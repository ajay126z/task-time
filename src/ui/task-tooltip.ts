import type { Activity, ActivityColor, TaskPriority } from "../core/types";
import { DEFAULT_PRIORITY_TAGS, displayTaskName, priorityFromTitle } from "../domain/priority";
import { renderActivityLabel } from "./activity-label";
import { checklistProgress } from "./children-view";
import { tintActivity } from "./activity-tint";
import { readableTitle, renderTaskTitle, type OpenTaskLink } from "./task-links";
export function markRepeat(host: Element, task: Activity) {
  if (!task.repeat) return;
  host.classList.toggle("is-repeat", true);
  host.classList.toggle("is-projected", true);
  host.classList.toggle("has-repeat-conflict", !!task.repeat.conflict);
  host.setAttribute("aria-description", task.repeat.description);

}

let activeClose: (() => void) | undefined;
let nextId = 0;
/** Link-bearing popups allow the pointer to cross the gap from the calendar. */
export function bindTaskTooltip(host: Element, task: Activity, time: string, tags = DEFAULT_PRIORITY_TAGS as Record<TaskPriority, string>, colors?: ActivityColor[], open?: OpenTaskLink) {
  if (host.closest?.(".tasktime-no-tooltips")) return;
  let close: (() => void) | undefined;
  const hide = () => close?.();
  let leave = (_event: Event) => hide();
  const show = (event: Event) => {
    if (("buttons" in event && event.buttons) || (event.type === "focus" && !host.matches(":focus-visible"))) return;
    activeClose?.();
    const doc = host.ownerDocument, win = doc.defaultView;
    if (!win || !host.isConnected) return;
    const popup = doc.body.createDiv({ cls: "tasktime-task-tooltip" });
    popup.id = `tasktime-task-tooltip-${++nextId}`; popup.setAttribute("role", "tooltip");
    const add = (cls: string, text: string) => { return popup.createDiv({ cls, text }); };
    tintActivity(popup, task.name, colors);
    const kind = task.plainBullet ? "Event" : task.done ? "Completed task" : "Task";
    const header = add("tasktime-tooltip-kind", kind);
    if (task.plainBullet) header.addClass("is-event");
    const priority = !task.plainBullet && priorityFromTitle(task.name, tags);
    if (priority) header.createSpan({ cls: "tasktime-priority", text: priority + " priority" });
    renderActivityLabel(add("tasktime-tooltip-name", ""), displayTaskName(task.name, tags, task.plainBullet), colors, open);
    add("tasktime-tooltip-time", time);
    if (task.repeat) add("tasktime-tooltip-meta", "↻ " + task.repeat.description);
    const children = task.children ?? [];
    const { done, total } = checklistProgress(children);
    if (children.length) add("tasktime-tooltip-summary", total ? done + "/" + total + " complete" : "Notes");
    for (const item of children.slice(0, 6)) {
      const row = add("tasktime-tooltip-child", item.checked === undefined ? "• " : item.checked ? "☑ " : "☐ ");
      if (open) renderTaskTitle(row.createSpan(), item.text, open);
      else row.appendText(readableTitle(item.text));
      if (item.checked) row.addClass("is-done");
      row.style.paddingInlineStart = String(item.depth * 12) + "px";
    }
    if (children.length > 6) add("tasktime-tooltip-meta", "+" + (children.length - 6) + " more");
    host.setAttribute("aria-describedby", popup.id);
    const r = host.getBoundingClientRect(), p = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(8, Math.min(r.left, win.innerWidth - p.width - 8))}px`;
    popup.style.top = `${Math.max(8, r.bottom + p.height + 16 < win.innerHeight ? r.bottom + 8 : r.top - p.height - 8)}px`;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") hide(); };
    const observer = new win.MutationObserver(() => { if (!host.isConnected) hide(); });
    let timer: number | undefined;
    if (popup.querySelector(".tasktime-task-link")) {
      popup.addClass("has-links");
      const stay = () => win.clearTimeout(timer);
      leave = event => {
        if (!(event as MouseEvent).relatedTarget) return hide();
        stay();
        timer = win.setTimeout(hide, 220);
      };
      popup.addEventListener("mouseenter", stay);
      popup.addEventListener("focusin", stay);
      popup.addEventListener("mouseleave", hide);
      popup.addEventListener("focusout", leave);
    }
    close = () => {
      win.clearTimeout(timer);
      leave = () => hide();
      popup.remove(); host.removeAttribute("aria-describedby"); observer.disconnect();
      doc.removeEventListener("scroll", hide, true); doc.removeEventListener("keydown", key); win.removeEventListener("blur", hide); win.removeEventListener("resize", hide);
      if (activeClose === close) activeClose = undefined; close = undefined;
    };
    activeClose = close; observer.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("scroll", hide, true); doc.addEventListener("keydown", key); win.addEventListener("blur", hide); win.addEventListener("resize", hide);
  };
  host.addEventListener("mouseenter", show); host.addEventListener("focus", show);
  host.addEventListener("mouseleave", event => leave(event)); host.addEventListener("blur", event => leave(event)); host.addEventListener("pointerdown", hide);
}
export function taskIsPast(task: Activity, pastDay: boolean, now: number | null): boolean {
  return !task.allDay && (pastDay || (now !== null && task.start + task.duration <= now));
}
