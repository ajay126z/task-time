import { weekAllocation, type cyclePeriod, type cycleStats } from "../../domain/cycle";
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

export function shareLabel(minutes: number, total: number) {
  const percent = Math.round(100 * minutes / total);
  return percent === 0 ? "<1%" : percent === 100 && minutes < total ? ">99%" : percent + "%";
}

export function drawAllocation(root: HTMLElement, stats: Stats, days?: string[], highlight?: { tag?: string; toggle(tag: string): void }) {
  const items = days ? weekAllocation(stats, days).sort((a, b) => b.minutes - a.minutes) : stats.allocation;
  const total = items.reduce((sum, item) => sum + item.minutes, 0);
  if (!total) {
    if (highlight && days) root.createDiv({ cls: "tasktime-cycle-caption", text: "No scheduled time in this week’s counted hours." });
    return;
  }
  const section = root.createDiv({ cls: "tasktime-cycle-distribution" });
  section.createEl("h5", { text: days ? "Week by category" : "Cycle by category" });
  for (const item of items) {
    const row = section.createDiv({ cls: "tasktime-cycle-allocation" });
    if (item.color) row.style.setProperty("--tt-tint", item.color);
    const name = row.createEl(highlight ? "button" : "span", { cls: "tasktime-cycle-category", text: item.name });
    if (highlight) {
      name.setAttribute("aria-pressed", String(highlight.tag === item.tag));
      name.setAttribute("aria-label", "Highlight " + item.name + " across weeks");
      name.setAttribute("data-tt-nav", "week-category-" + stats.allocation.findIndex(entry => entry.tag === item.tag));
      name.onclick = () => highlight.toggle(item.tag);
    }
    const line = row.createDiv({ attr: { "aria-hidden": "true" } });
    line.style.setProperty("--tt-share", (100 * item.minutes / total) + "%");
    row.createSpan({ cls: "tasktime-cycle-duration", text: formatDuration(item.minutes) });
    row.createSpan({ cls: "tasktime-cycle-share", text: shareLabel(item.minutes, total) });
  }
}

export function drawCyclePanel(root: HTMLElement, context: PlannerContext, period: ReturnType<typeof cyclePeriod>,
  stats: Stats, display: CycleDisplay, today: string, now: number) {
  const { plugin, date } = context;
  const { selection } = display;
  const data = plugin.data;
  const header = root.createDiv({ cls: "tasktime-cycle-panel-head" });
  if (selection === "week") {
    const picker = header.createEl("select", { cls: "tasktime-cycle-week-picker", attr: {
      "aria-label": "Choose week", "data-tt-nav": "cycle-week-picker",
    } });
    for (let i = 0; i < period.weeks; i++) {
      const start = period.days[Math.max(0, i * 7 - period.offset)];
      const end = period.days[Math.min(period.days.length, (i + 1) * 7 - period.offset) - 1];
      const number = data.showCycleWeekNumbers ? weekNumber(start, data.weekStartsOn).week : i + 1;
      picker.createEl("option", { value: start, text: "Week " + number + " · " + short.format(parseKey(start)) + " – " + short.format(parseKey(end)) });
      if (date >= start && date <= end) picker.value = start;
    }
    picker.onchange = () => context.selectDate(picker.value, "week");
  } else header.createEl("h4", { text: selection ? long.format(parseKey(date)) : "Cycle overview" });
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
  const highlight = display.metric === "weekly" && data.cycleLayout === "grid" ? {
    tag: display.category,
    toggle(tag: string) {
      display.category = display.category === tag ? undefined : tag;
      context.render();
    },
  } : undefined;
  const rows = days.map(day => stats.rows.get(day)!).filter(row => selection === "day" || row.included);
  if (!selection) {
    const range = short.format(parseKey(days[0])) + " – " + short.format(parseKey(days[days.length - 1]));
    root.createDiv({ cls: "tasktime-cycle-caption", text: range + " · " + rows.length + " of " + days.length + " days counted" });
  } else if (selection === "day" && !rows[0].included) root.createDiv({ cls: "tasktime-cycle-caption", text: "Excluded from cycle totals" });
  const totals = root.createDiv({ cls: "tasktime-cycle-totals" });
  for (const [label, key] of [["Scheduled", "booked"], ["Available", "free"]] as const) {
    const box = totals.createDiv();
    box.createSpan({ text: label });
    box.createEl("strong", { text: formatDuration(rows.reduce((sum, row) => sum + row[key], 0)) });
  }
  if (!selection) {
    if (data.activityColorsEnabled) drawAllocation(root, stats, undefined, highlight);
    const { done, total } = completionCounts(days.flatMap(day => [...plugin.getPlan(day), ...plugin.getAllDay(day)]));
    root.createEl("h5", { text: "Daily tasks" });
    root.createDiv({ cls: "tasktime-cycle-caption", text: total ? done + " completed · " + (total - done) + " remaining" : "No tasks in this cycle." });
    root.createDiv({ cls: "tasktime-hint", text: "Select a week or date to plan activities." });
    return;
  }
  const lists = new PlannerTaskLists(context);
  const weekly = data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks;
  if (selection === "week") {
    if (data.activityColorsEnabled) drawAllocation(root, stats, days, highlight);
    if (weekly) lists.drawWeeklyNoteTasks(root);
    lists.drawWeekList(root, now, today, header);
  } else {
    lists.drawTaskListHeader(root, date, "Tasks");
    lists.drawAllDay(root, date);
    lists.drawList(root, plugin.getPlan(date), today === date ? now : null);
    if (weekly) lists.drawWeeklyNoteTasks(root);
  }
}
