import { parseKey } from "../../domain/plan";
import type { PlannerContext } from "./context";
import { iconButton } from "./icon-button";
import { PlannerTaskLists } from "./task-lists";

const heading = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/** Keep a scroll target for every date, but only build task controls near the viewport. */
export function drawCycleAgenda(panel: HTMLElement, upper: HTMLElement, context: PlannerContext,
  days: string[], today: string, now: number, offset: number, follow?: (day: string) => void) {
  panel.addClass("is-period-agenda");
  const lists = new PlannerTaskLists(context);
  const groups = days.map(day => panel.createDiv({ cls: "tasktime-month-agenda-day tasktime-cycle-agenda-day",
    attr: { "data-agenda-date": day } }));

  const rendered = new Set<number>();
  function populate(index: number) {
    const radius = Math.max(7, Math.ceil(panel.clientHeight / 60));
    for (let i = Math.max(0, index - radius); i <= Math.min(days.length - 1, index + radius); i++) {
      if (rendered.has(i)) continue;
      rendered.add(i);
      const group = groups[i], day = days[i];
      lists.bindDayListTarget(group, day);
      lists.drawTaskListHeader(group, day, heading.format(parseKey(day)));
      if (follow && context.plugin.data.hideCycleWeekNumbers) {
        const header = group.querySelector<HTMLElement>(".tasktime-task-list-header")!;
        iconButton(header, "calendar-range", "Show selected week", () => context.selectDate(day, "week"));
      }
      lists.drawAllDay(group, day);
      const plan = context.plugin.getPlan(day);
      if (plan.length) lists.drawList(group, plan, day === today ? now : null, day);
    }
  }
  // A week already has its own header, note shelf and collapsible lists.
  // Append later days without changing the selected week as they scroll into view.
  let current = follow ? days.indexOf(context.date) : 0;
  populate(current);
  if (follow) groups[current].addClass("is-agenda-focus");
  const top = () => panel.getBoundingClientRect().top + (panel.clientTop || 0);
  const anchor = groups[current].getBoundingClientRect();
  if (follow) panel.scrollTop = anchor.top - top() + Math.min(offset, anchor.height - 1);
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
    if (!follow) { current = index; return; }
    follow(days[index]);
    for (const i of [current, index]) {
      const active = i === index;
      groups[i].classList.toggle("is-agenda-focus", active);
      const cell = upper.querySelector<HTMLElement>('[data-cycle-date="' + days[i] + '"]');
      if (!cell) continue;
      cell.setAttribute("aria-pressed", String(active));
      cell.tabIndex = active ? 0 : -1;
      if (active) {
        const bounds = upper.getBoundingClientRect(), rect = cell.getBoundingClientRect();
        const inset = upper.querySelector<HTMLElement>(".tasktime-cycle-ruler")?.offsetHeight ?? 36;
        if (rect.top < bounds.top + inset || rect.bottom > bounds.bottom) {
          upper.scrollTop += rect.top - bounds.top - (upper.clientHeight - rect.height) / 2;
        }
      }
    }
    current = index;
  };
}
