import type { cyclePeriod, cycleStats } from "../../domain/cycle";
import { formatDuration, parseKey } from "../../domain/plan";
import { weekNumber } from "../../domain/weekly";
import { completionCounts } from "../../domain/task-details";
import type { PlannerContext } from "./context";
import type { CycleDisplay } from "./cycle";
import { iconButton } from "./icon-button";
import { PlannerTaskLists } from "./task-lists";

type Stats = ReturnType<typeof cycleStats>;
const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const long = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function drawAllocation(root: HTMLElement, stats: Stats) {
  for (const item of stats.allocation) {
    const row = root.createDiv({ cls: "tasktime-cycle-allocation" });
    row.createSpan({ text: item.name });
    const line = row.createDiv();
    line.style.setProperty("--tt-share", Math.round(100 * item.minutes / stats.scheduled) + "%");
    if (item.color) line.style.setProperty("--tt-tint", item.color);
    row.createSpan({ text: formatDuration(item.minutes) });
  }
}

export function drawCyclePanel(root: HTMLElement, context: PlannerContext, period: ReturnType<typeof cyclePeriod>,
  stats: Stats, display: CycleDisplay, today: string, now: number) {
  const { plugin, date } = context;
  const { selection } = display;
  const data = plugin.data;
  const header = root.createDiv({ cls: "tasktime-cycle-panel-head" });
  const index = Math.floor((period.offset + period.days.indexOf(date)) / 7);
  const number = data.showCycleWeekNumbers ? weekNumber(date, data.weekStartsOn).week : index + 1;
  const label = selection === "week" ? "Week " + number : selection === "day" ? long.format(parseKey(date)) : "Cycle overview";
  header.createEl("h4", { text: label });
  if (selection) {
    iconButton(header, "arrow-up-right", "Open " + selection, () => {
      context.mode = selection;
      context.selectDate(date);
    }).addClass("tasktime-cycle-open");
    iconButton(header, "x", "Clear selection", () => {
      display.scroll = context.contentEl.querySelector(".tasktime-clock-pane")?.scrollTop;
      context.selectDate(date);
      context.contentEl.querySelector<HTMLElement>('[data-cycle-date="' + date + '"]')?.focus({ preventScroll: true });
    });
  } else {
    iconButton(header, "panel-right-close", "Hide details panel", () => {
      data.hideCyclePanel = true;
      void plugin.persist();
    });
  }
  const days = selection === "week" ? context.displayedDays : selection === "day" ? [date] : period.days;
  const rows = days.map(day => stats.rows.get(day)!).filter(row => selection === "day" || row.included);
  if (selection !== "day") {
    const range = short.format(parseKey(days[0])) + " – " + short.format(parseKey(days[days.length - 1]));
    root.createDiv({ cls: "tasktime-cycle-caption", text: range + " · " + rows.length + " of " + days.length + " days counted" });
  } else if (!rows[0].included) root.createDiv({ cls: "tasktime-cycle-caption", text: "Excluded from cycle totals" });
  const totals = root.createDiv({ cls: "tasktime-cycle-totals" });
  for (const [label, key] of [["Scheduled", "booked"], ["Available", "free"]] as const) {
    const box = totals.createDiv();
    box.createSpan({ text: label });
    box.createEl("strong", { text: formatDuration(rows.reduce((sum, row) => sum + row[key], 0)) });
  }
  if (!selection) {
    if (data.activityColorsEnabled && stats.allocation.length) {
      root.createEl("h5", { text: "Time allocation" });
      drawAllocation(root, stats);
    }
    const { done, total } = completionCounts(days.flatMap(day => [...plugin.getPlan(day), ...plugin.getAllDay(day)]));
    root.createEl("h5", { text: "Daily tasks" });
    root.createDiv({ cls: "tasktime-cycle-caption", text: total ? done + " completed · " + (total - done) + " remaining" : "No tasks in this cycle." });
    root.createDiv({ cls: "tasktime-hint", text: "Select a week or date to plan activities." });
    return;
  }
  const lists = new PlannerTaskLists(context);
  const weekly = data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks;
  if (selection === "week") {
    if (weekly) lists.drawWeeklyNoteTasks(root);
    lists.drawWeekList(root, now, today, header);
  } else {
    lists.drawTaskListHeader(root, date, "Tasks");
    lists.drawAllDay(root, date);
    lists.drawList(root, plugin.getPlan(date), today === date ? now : null);
    if (weekly) lists.drawWeeklyNoteTasks(root);
  }
}
