import { parseKey } from "../../domain/plan";
import type { PlannerContext } from "./context";
import { PlannerTaskLists } from "./task-lists";

const heading = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/** Keep a scroll target for every date, but only build task controls near the viewport. */
export function drawCycleAgenda(panel: HTMLElement, upper: HTMLElement, context: PlannerContext,
  days: string[], today: string, now: number, offset: number, follow: (day: string) => void) {
  panel.addClass("is-period-agenda");
  const lists = new PlannerTaskLists(context);
  const scopes = panel.querySelector<HTMLElement>(".tasktime-cycle-scopes")!;
  const groups = days.map(day => panel.createDiv({ cls: "tasktime-month-agenda-day tasktime-cycle-agenda-day",
    attr: { "data-agenda-date": day } }));
  const cells = new Map(Array.from(upper.querySelectorAll<HTMLElement>(".tasktime-cycle-cell"),
    cell => [cell.getAttribute("data-cycle-date"), cell]));
  const rendered = new Set<number>();
  function populate(index: number) {
    const radius = Math.max(7, Math.ceil(panel.clientHeight / 60));
    for (let i = Math.max(0, index - radius); i <= Math.min(days.length - 1, index + radius); i++) {
      if (rendered.has(i)) continue;
      rendered.add(i);
      const group = groups[i], day = days[i];
      lists.bindDayListTarget(group, day);
      lists.drawTaskListHeader(group, day, heading.format(parseKey(day)));
      lists.drawAllDay(group, day);
      const plan = context.plugin.getPlan(day);
      if (plan.length) lists.drawList(group, plan, day === today ? now : null, day);
    }
  }
  let current = days.indexOf(context.date);
  populate(current);
  groups[current].addClass("is-agenda-focus");
  const top = () => scopes.getBoundingClientRect().bottom ?? 0;
  const anchor = groups[current].getBoundingClientRect();
  panel.scrollTop = anchor.top - top() + Math.min(offset, anchor.height - 1);
  panel.onscroll = () => {
    if (context.busy || !context.contentEl.contains(panel)) return;
    const edge = top() + 2;
    let index = 0, end = days.length;
    while (index + 1 < end) {
      const mid = Math.floor((index + end) / 2);
      if (groups[mid].getBoundingClientRect().top <= edge) index = mid;
      else end = mid;
    }
    if (current === index) return;
    const before = groups[index].getBoundingClientRect().top;
    populate(index);
    panel.scrollTop += groups[index].getBoundingClientRect().top - before;
    for (const i of [current, index]) {
      const active = i === index;
      groups[i].classList.toggle("is-agenda-focus", active);
      const cell = cells.get(days[i]);
      if (!cell) continue;
      cell.setAttribute("aria-pressed", String(active));
      cell.tabIndex = active ? 0 : -1;
      if (active) {
        const bounds = upper.getBoundingClientRect(), rect = cell.getBoundingClientRect();
        if (rect.top < bounds.top + 36 || rect.bottom > bounds.bottom) {
          upper.scrollTop += rect.top - bounds.top - (upper.clientHeight - rect.height) / 2;
        }
      }
    }
    current = index;
    follow(days[index]);
  };
}
