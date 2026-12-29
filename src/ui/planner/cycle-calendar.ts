import type { cyclePeriod } from "../../domain/cycle";
import { parseKey } from "../../domain/plan";
import { completionCounts } from "../../domain/task-details";
import { isWeekend, weekNumber } from "../../domain/weekly";
import { monthDays } from "../calendar/month";
import type { PlannerContext } from "./context";
import type { CycleDisplay } from "./cycle";

const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const short = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });

export function cycleTaskStatus(plugin: PlannerContext["plugin"], day: string) {
  const { done, total } = completionCounts([...plugin.getPlan(day), ...plugin.getAllDay(day)]);
  return {
    marker: total ? done === total ? "all-done" : "has-open" : "",
    label: total ? done + " of " + total + " tasks done" : "No tasks",
  };
}

export function drawCycleCalendar(root: HTMLElement, { date, plugin }: PlannerContext,
  period: ReturnType<typeof cyclePeriod>, today: string, display: CycleDisplay,
  bindWeek: (button: HTMLElement, first: string, selected: boolean, key: string) => void,
  bindDate: (button: HTMLElement, day: string, index: number) => void) {
  const { data } = plugin;
  const cards = root.createDiv({ cls: "tasktime-cycle-calendar" });
  const indices = new Map(period.days.map((day, i) => [day, i]));
  for (const month of new Set(period.days.map(day => day.slice(0, 7)))) {
    const days = monthDays(month + "-01", data.weekStartsOn);
    const card = cards.createEl("section", { cls: "tasktime-cycle-card" });
    card.createEl("h4", { text: monthLabel.format(parseKey(month + "-01")) });
    const labels = card.createDiv({ cls: "tasktime-cycle-card-row" });
    labels.createSpan({ text: "Wk" });
    for (const day of days.slice(0, 7)) labels.createSpan({ text: weekday.format(parseKey(day)) });
    for (let i = 0; i < days.length && days[i].slice(0, 7) <= month; i += 7) {
      const row = card.createDiv({ cls: "tasktime-cycle-card-row" });
      const week = days.slice(i, i + 7);
      // A week spanning two cards has one selection and two distinct focus targets.
      const first = week.find(day => indices.has(day));
      const last = week[6] > period.end ? period.end : week[6];
      const number = first && (data.showCycleWeekNumbers ? weekNumber(first, data.weekStartsOn).week
        : 1 + Math.floor((indices.get(first)! + period.offset) / 7));
      if (first && number) {
        const selected = display.selection === "week" && week.includes(date);
        if (selected) row.addClass("is-selected-week");
        const label = "Select week " + number + " · " + short.format(parseKey(first)) + " – " + short.format(parseKey(last));
        const key = month + "/" + first;
        const button = row.createEl("button", { cls: "tasktime-cycle-week", text: String(number),
          attr: { "aria-label": label, title: label, "aria-pressed": String(selected), "data-cycle-week": key } });
        bindWeek(button, first, selected, key);
      } else row.createSpan();
      for (const day of week) {
        if (!day.startsWith(month)) { row.createSpan(); continue; }
        const text = String(Number(day.slice(-2)));
        const index = indices.get(day);
        if (index === undefined) {
          row.createSpan({ cls: "tasktime-cycle-outside", text, attr: { "aria-hidden": "true" } });
          continue;
        }
        const status = cycleTaskStatus(plugin, day);
        const label = day + " · Week " + number + " · " + status.label;
        const cell = row.createEl("button", { cls: "tasktime-cycle-cell", text, attr: {
          title: label, "aria-label": label, "data-cycle-date": day, tabindex: day === date ? "0" : "-1",
          "aria-pressed": String(display.selection === "day" && date === day),
        } });
        if (day === today) cell.setAttribute("aria-current", "date");
        if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
        if (status.marker) cell.addClass(status.marker);
        bindDate(cell, day, index);
      }
    }
  }
}
