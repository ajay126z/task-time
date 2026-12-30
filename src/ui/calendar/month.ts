import type { Activity, ActivityColor, BlockDuration, TaskPriority } from "../../core/types";
import { taskTitleParts } from "../task-links";
import { activityColor } from "../../domain/activity-colors";
import { tintActivity } from "../activity-tint";
import { bindTaskTooltip, markRepeat } from "../task-tooltip";
import { bindTaskContext, type TaskMenuPoint } from "../task-actions";
import { completionCounts } from "../../domain/task-details";
import type { DayHours } from "../../domain/hours";
import { formatBlocks, timeBlocks } from "../../domain/time-blocks";
import { taskIsPast } from "../task-tooltip";
import { bindAllDaySource, bindAllDayTarget } from "./all-day-drag";
import { addDays, dateKey, formatClock, formatDuration, parseKey } from "../../domain/plan";
import { isWeekend, weekStart, weekNumber } from "../../domain/weekly";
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
  registerUpdate?(update: (day: string, selected: string) => void): void;
  activityColors?: ActivityColor[];
  blockDuration?: BlockDuration;
  weekendDays?: readonly number[];
  shadeWeekends?: boolean;
  excludeBlockWeekends?: boolean;
  hours?: DayHours;
  showWeeks?: boolean;
  compact?: boolean;
  cycle?: {
    start: string; end: string;
    week(day: string): number;
    bind(cell: HTMLElement, day: string): void;
  };
  date: string; today: string; weekStartsOn: number; clockFormat: "12h" | "24h";
  priorityTags: Record<TaskPriority, string>; tasks(date: string): Activity[];
  onMenu(point: TaskMenuPoint, day: string, task: Activity): void;
  select(date: string): void;
  openWeek(date: string): void;
  move(from: string, id: string, to: string): Promise<boolean>;
  busy(value: boolean): void;
}) {
  const days = monthDays(options.date, options.weekStartsOn);
  const cells = new Map<string, HTMLButtonElement>();
  const grid = root.createDiv({ cls: "tasktime-month-grid", attr: { "aria-label": "Month calendar" } });
  if (options.compact) grid.addClass("is-compact-month");
  if (options.showWeeks === false) grid.addClass("without-week-numbers");
  else grid.createDiv({ cls: "tasktime-month-weekday", text: "Wk" });
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  for (const day of days.slice(0, 7)) grid.createDiv({ cls: "tasktime-month-weekday",
    text: weekday.format(parseKey(day)) });
  for (const [index, day] of days.entries()) {
    if (options.showWeeks !== false && index % 7 === 0) {
      const first = options.cycle && day < options.cycle.start ? options.cycle.start : day;
      if (options.cycle && (days[index + 6] < first || day > options.cycle.end)) grid.createSpan();
      else {
        const { year, week: calendarWeek } = weekNumber(first, options.weekStartsOn);
        const week = options.cycle?.week(first) ?? calendarWeek;
        const button = grid.createEl("button", { cls: "tasktime-month-week-number", text: String(week),
          attr: { "aria-label": `Open week ${week}, ${year}`, title: `Week ${week}, ${year}` } });
        button.onclick = () => options.openWeek(first);
      }
    }
    if (options.cycle && (day < options.cycle.start || day > options.cycle.end)) {
      grid.createSpan({ cls: "tasktime-cycle-outside", text: String(Number(day.slice(-2))) });
    } else drawCell(day, options.date);
  }
  options.registerUpdate?.((day, selected) => {
    const previous = cells.get(day);
    if (!previous) return;
    const focused = previous === root.ownerDocument.activeElement;
    const cell = drawCell(day, selected);
    previous.replaceWith(cell);
    if (focused) cell.focus({ preventScroll: true });
  });
  return cells;

  function drawCell(day: string, selected: string) {
    const tasks = [...options.tasks(day)].sort((a, b) =>
      Number(!!a.done) - Number(!!b.done) || Number(!!b.allDay) - Number(!!a.allDay) || a.start - b.start);
    const { done, total } = completionCounts(tasks);
    const events = tasks.length - total;
    const eventCount = `${events} ${events === 1 ? "event" : "events"}`;
    const summary = `${day}: ${total} ${total === 1 ? "task" : "tasks"}${total ? `, ${done} complete` : ""}${events ? `, ${eventCount}` : ""}`;
    const cell = grid.createEl("button", { cls: "tasktime-month-day", attr: {
      tabindex: day === selected ? "0" : "-1",
      "aria-label": summary, "aria-pressed": String(day === selected),
    } });
    const weekend = isWeekend(day, options.weekendDays);
    if (options.shadeWeekends && weekend) cell.addClass("tasktime-weekend");
    if (options.blockDuration && day >= options.today && !(options.excludeBlockWeekends && weekend)) {
      const blocks = timeBlocks(tasks, options.blockDuration, day === options.today ? nowMin : null, options.hours);
      const info = `${formatBlocks(blocks.available)} free of ${formatBlocks(blocks.remaining)} remaining ${blocks.duration}-minute blocks`;
      cell.setAttribute("title", info);
      cell.setAttribute("aria-label", `${summary}, ${info}`);
    }
    cells.set(day, cell);
    if (day.slice(0, 7) !== options.date.slice(0, 7)) cell.addClass("is-other-month");
    if (day === options.today) { cell.addClass("is-today"); cell.setAttribute("aria-current", "date"); }
    if (!options.cycle && day === selected) cell.addClass("is-selected");
    const top = cell.createSpan({ cls: "tasktime-month-day-top" });
    top.createSpan({ cls: "tasktime-month-number", text: String(parseKey(day).getDate()) });
    if (!options.cycle) bindAllDayTarget(cell, () => ({ date: day, preserveTime: true }), (task, target) => options.move(task.date, task.id, target.date));
    // Compact places dots under the date. Narrow Detailed cells use the same colors in the corner.
    if (tasks.length && (options.compact || options.activityColors?.length)) {
      const colors = new Set<string>();
      if (options.activityColors?.length) {
        for (const task of tasks) {
          const color = activityColor(task.name, options.activityColors)?.color;
          if (color) colors.add(color);
          if (colors.size === 3) break;
        }
      }
      if (!colors.size && options.compact) colors.add("var(--text-muted)");
      if (colors.size) {
        const dots = cell.createSpan({ cls: "tasktime-month-colors", attr: { "aria-hidden": "true" } });
        for (const color of colors) dots.createSpan().style.setProperty("--tt-tint", color);
      }
    }
    if (!options.compact) {
      if (events) {
        cell.addClass("has-events");
        if (!tasks.slice(0, 2).some(task => task.plainBullet)) cell.addClass("has-hidden-events");
        top.createSpan({ cls: "tasktime-month-events", attr: { title: eventCount, "aria-hidden": "true" } });
      }
      if (total) {
        const count = top.createSpan({ cls: "tasktime-month-count", text: `${done}/${total}`,
          attr: { title: `${done} of ${total} tasks complete` } });
        if (done === total) count.addClass("is-complete");
        const meter = cell.createSpan({ cls: "tasktime-month-meter", attr: { "aria-hidden": "true" } });
        meter.style.setProperty("--tasktime-month-progress", `${100 * done / total}%`);
      } else if (tasks.length) {
        top.createSpan({ cls: "tasktime-month-count", text: String(tasks.length) });
      }
      for (const task of tasks.slice(0, 2)) {
        const name = displayTaskName(task.name, options.priorityTags, task.plainBullet, options.activityColors);
        const time = task.allDay ? "All-day" : formatClock(task.start, options.clockFormat);
        const preview = cell.createSpan({ cls: `tasktime-month-preview${task.done ? " is-done" : ""}${task.allDay ? " is-all-day" : ""}`,
          // Prevent the date button's native availability tooltip from covering this preview.
          attr: { title: "", "aria-label": `${task.plainBullet ? "Event · " : ""}${time} · ${name} — Drag to another date` } });
        if (!task.allDay) preview.setAttribute("data-tt-slot", day + "/" + task.start);
        tintActivity(preview, task.name, options.activityColors);
        if (task.plainBullet) preview.addClass("is-event");
        if (!task.allDay) preview.createSpan({ cls: "tasktime-month-start", text: time });
        preview.createSpan({ cls: "tasktime-month-name", text: taskTitleParts(name).map(part => part.text).join("") });
        preview.classList.toggle("is-past", taskIsPast(task, day < options.today, day === options.today ? nowMin : null));
        const range = task.allDay ? time : time + "–" + formatClock(task.start + task.duration, options.clockFormat)
          + " · " + formatDuration(task.duration);
        bindTaskTooltip(preview, task, range, options.priorityTags, options.activityColors);
        markRepeat(preview, task);
        bindTaskContext(preview, point => options.onMenu(point, day, task),
          event => !("pointerType" in event && event.pointerType === "touch"));
        bindAllDaySource(preview, { date: day, id: task.id, name: task.name, preserveTime: !task.allDay }, busy => options.busy(busy));
      }
      if (tasks.length > 2) cell.createSpan({ cls: "tasktime-month-more", text: `+${tasks.length - 2} more` });
    }
    if (options.cycle) {
      options.cycle.bind(cell, day);
      return cell;
    }
    cell.onclick = () => options.select(day);
    cell.onkeydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1
        : event.key === "ArrowUp" ? -7 : event.key === "ArrowDown" ? 7 : 0;
      if (!step) return;
      event.preventDefault();
      const planner = root.closest(".tasktime-view");
      options.select(addDays(day, step));
      planner?.querySelector<HTMLButtonElement>('.tasktime-month-day[aria-pressed="true"]')?.focus();
    };
    return cell;
  }
}
