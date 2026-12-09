import { taskIsPast } from "../task-tooltip";
import { bindAllDaySource, bindAllDayTarget } from "./all-day-drag";
import type { Activity, TaskPriority } from "../../core/types";
import { addDays, dateKey, formatClock, parseKey } from "../../domain/plan";
import { weekStart, weekNumber } from "../../domain/weekly";
import { displayTaskName } from "../../domain/priority";

export function monthDays(date: string, firstWeekday: number): string[] {
  const first = `${date.slice(0, 7)}-01`;
  const start = weekStart(first, firstWeekday);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
export function shiftMonth(date: string, offset: number): string {
  const value = parseKey(date), day = value.getDate();
  value.setDate(1); value.setMonth(value.getMonth() + offset);
  const last = new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate();
  value.setDate(Math.min(day, last));
  return dateKey(value);
}
export function drawMonth(root: HTMLElement, options: {
  showWeeks?: boolean;
  date: string; today: string; weekStartsOn: number; clockFormat: "12h" | "24h";
  priorityTags: Record<TaskPriority, string>; tasks(date: string): Activity[];
  select(date: string): void;
  openWeek(date: string): void;
  move(from: string, id: string, to: string): Promise<boolean>;
  busy(value: boolean): void;
}) {
  const days = monthDays(options.date, options.weekStartsOn);
  const cells = new Map<string, HTMLButtonElement>();
  const grid = root.createDiv({ cls: "tasktime-month-grid", attr: { "aria-label": "Month calendar" } });
  if (options.showWeeks === false) grid.addClass("without-week-numbers");
  else grid.createDiv({ cls: "tasktime-month-weekday", text: "Wk" });
  for (const day of days.slice(0, 7)) grid.createDiv({ cls: "tasktime-month-weekday",
    text: new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(parseKey(day)) });
  for (const [index, day] of days.entries()) {
    if (options.showWeeks !== false && index % 7 === 0) {
      const { year, week } = weekNumber(day, options.weekStartsOn);
      const button = grid.createEl("button", { cls: "tasktime-month-week-number", text: String(week),
        attr: { "aria-label": `Open week ${week}, ${year}`, title: `Week ${week}, ${year}` } });
      button.onclick = () => options.openWeek(day);
    }
    const tasks = options.tasks(day);
    const done = tasks.filter(task => task.done).length;
    const cell = grid.createEl("button", { cls: "tasktime-month-day", attr: {
      "aria-label": `${day}: ${tasks.length} tasks, ${done} complete`, "aria-pressed": String(day === options.date),
    } });
    cells.set(day, cell);
    if (day.slice(0, 7) !== options.date.slice(0, 7)) cell.addClass("is-other-month");
    if (day === options.today) { cell.addClass("is-today"); cell.setAttribute("aria-current", "date"); }
    if (day === options.date) cell.addClass("is-selected");
    cell.createSpan({ cls: "tasktime-month-number", text: String(parseKey(day).getDate()) });
    if (tasks.length) cell.createSpan({ cls: "tasktime-month-count", text: `${done}/${tasks.length}` });
    bindAllDayTarget(cell, () => ({ date: day, preserveTime: true }), (task, target) => options.move(task.date, task.id, target.date));
    for (const task of tasks.slice(0, 2)) {
      const preview = cell.createSpan({ cls: `tasktime-month-preview${task.done ? " is-done" : ""}`,
        text: `${task.allDay ? "" : formatClock(task.start, options.clockFormat) + " "}${displayTaskName(task.name, options.priorityTags)}`,
        attr: { title: `Drag ${task.name} to another date` } });
      const now = new Date();
      preview.classList.toggle("is-past", taskIsPast(task, day < options.today, day === options.today ? now.getHours() * 60 + now.getMinutes() : null));
      bindAllDaySource(preview, { date: day, id: task.id, name: task.name, preserveTime: !task.allDay }, busy => options.busy(busy));
    }
    if (tasks.length > 2) cell.createSpan({ cls: "tasktime-month-more", text: `+${tasks.length - 2} more` });
    cell.onclick = () => options.select(day);
  }
  return cells;
}
