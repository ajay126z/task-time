import { drawCycleCalendar, cycleTaskStatus } from "./cycle-calendar";
import { cycleStats, type cyclePeriod } from "../../domain/cycle";
import { categoryLabel } from "../../domain/activity-colors";
import { formatDuration, parseKey, toTime } from "../../domain/plan";
import { formatBlocks } from "../../domain/time-blocks";
import { isWeekend, weekNumber } from "../../domain/weekly";
import { bindAllDayTarget } from "../calendar/all-day-drag";
import { drawAllocation } from "./cycle-panel";
import { drawWeekBar, drawWeekLegend } from "./cycle-weekly";
import type { PlannerContext } from "./context";

export interface CycleDisplay {
  metric: "workload" | "availability" | "categories" | "weekly";
  category?: string;
  expanded: boolean;
  scroll?: number;
  lastClick?: number;
  selection?: "day" | "week";
  resetPanel?: boolean;
  reveal?: boolean;
}
const short = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const monthName = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const hours = (minutes: number) => formatDuration(minutes).replace("hr", "h");
const percent = (value: number) => Math.round(100 * value) + "%";

export function drawCycle(root: HTMLElement, header: HTMLElement, context: PlannerContext, period: ReturnType<typeof cyclePeriod>,
  today: string, now: number, display: CycleDisplay) {
  const { plugin, date } = context;
  const data = plugin.data;
  const stats = cycleStats(period.days, data, today, now, day => plugin.getPlan(day));
  const colors = data.activityColorsEnabled && data.activityColors.length > 0;
  if (!colors && (display.metric === "categories" || display.metric === "weekly")) display.metric = "workload";
  const calendar = data.cycleLayout === "calendar";
  const controls = header.createDiv({ cls: "tasktime-cycle-head" });
  const views = controls.createDiv({ cls: "tasktime-cycle-views", attr: { role: "group", "aria-label": "Cycle details" } });
  for (const [key, label] of [["overview", "Overview"], ["tasks", "Tasks"]] as const) {
    const active = !data.hideCyclePanel && data.cyclePanelMode === key;
    const button = views.createEl("button", { text: label, attr: {
      "aria-pressed": String(active), "data-tt-nav": "cycle-" + key,
    } });
    button.onclick = () => {
      if (active) return;
      data.cyclePanelMode = key;
      data.hideCyclePanel = false;
      display.lastClick = undefined;
      display.resetPanel = true;
      display.scroll = root.scrollTop;
      context.render();
      void plugin.persist();
    };
  }
  const options = colors ? data.activityColors : [];
  if (!colors || (display.category && !options.some(rule => rule.tag === display.category))) display.category = undefined;
  if (!calendar) {
    const metric = controls.createEl("select", { cls: "tasktime-cycle-metric", attr: {
      "aria-label": "Cycle visualization", "data-tt-nav": "cycle-metric",
    } });
    const time = colors ? metric.createEl("optgroup", { attr: { label: "Time" } }) : metric;
    time.createEl("option", { value: "workload", text: "Workload" });
    time.createEl("option", { value: "availability", text: "Availability" });
    if (colors) {
      const comparison = metric.createEl("optgroup", { attr: { label: "Compare categories" } });
      comparison.createEl("option", { value: "weekly", text: "Weekly breakdown" });
      comparison.createEl("option", { value: "categories", text: "Most time per day" });
      const group = metric.createEl("optgroup", { attr: { label: "Filter by category" } });
      for (const rule of options) group.createEl("option", { value: rule.tag, text: categoryLabel(rule) });
      group.createEl("option", { value: "untagged", text: "Uncategorized" });
    }
    metric.value = display.metric === "categories" ? (display.category ?? "categories") || "untagged" : display.metric;
    metric.onchange = () => {
      const value = metric.value;
      display.category = value.startsWith("#") ? value : value === "untagged" ? "" : undefined;
      display.metric = value === "workload" || value === "availability" || value === "weekly" ? value : "categories";
      context.render();
    };
  }
  const filter = display.metric === "categories" ? display.category : undefined;
  const rule = options.find(item => item.tag === filter);
  const measure = filter !== undefined ? rule ? categoryLabel(rule) : "Uncategorized"
    : display.metric === "availability" ? "Available" : "Scheduled";
  const range = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
  const dates = range.formatRange(parseKey(period.start), parseKey(period.end));
  const current = period.days.indexOf(today);
  const blocks = data.timeBlocksEnabled && data.showCycleBlocks ? stats.blocks : undefined;
  const elapsed = blocks ? blocks.elapsed / Math.max(1, blocks.minutes)
    : current < 0 ? (today < period.start ? 0 : 1) : (current + now / 1440) / period.days.length;
  const ordinal = blocks ? blocks.current === null ? formatBlocks(blocks.total) + " blocks" : "Block " + blocks.current + "/" + blocks.slots
    : current < 0 ? (elapsed ? "Finished" : "Upcoming") : "Week " + (1 + Math.floor((period.offset + current) / 7)) + "/" + period.weeks;
  const left = blocks ? hours(blocks.minutes - blocks.elapsed) + " left" : hours(stats.futureFree) + " available";
  const summary = header.createEl("details", { cls: "tasktime-block-panel tasktime-cycle-stats" });
  summary.open = display.expanded;
  const title = summary.createEl("summary", { cls: "tasktime-block-summary", attr: { "data-tt-nav": "time-strip" } });
  title.onclick = event => {
    event.preventDefault();
    display.expanded = summary.open = !summary.open;
  };
  title.setAttribute("aria-label", [dates, ordinal, left, "Cycle details"].join(" · "));
  title.createSpan({ cls: "tasktime-block-ordinal", text: ordinal });
  title.createEl("progress", { cls: "tasktime-block-progress", attr: { max: "1", value: String(elapsed),
    "aria-label": "Cycle elapsed", "aria-valuetext": percent(elapsed) + " elapsed" } });
  title.createSpan({ cls: "tasktime-block-left", text: left });
  const details = summary.createDiv({ cls: "tasktime-cycle-breakdown" });
  details.createEl("strong", { text: dates + " · " + percent(elapsed) + " elapsed" });
  const totals = details.createDiv({ cls: "tasktime-cycle-totals" });
  for (const [label, amount] of [["Capacity", stats.capacity], ["Scheduled", stats.scheduled],
    ["Unplanned", stats.unplanned], ["Available", stats.futureFree]] as const) {
    const box = totals.createDiv();
    box.createSpan({ text: label });
    box.createEl("strong", { text: hours(amount) });
  }
  if (blocks) {
    details.createDiv({ cls: "tasktime-cycle-blocks", text: data.cycleBlockDuration + "m blocks · " + formatBlocks(blocks.total)
      + " total · " + formatBlocks(stats.reserved) + " reserved · " + formatBlocks(blocks.available) + " available" });
  }
  details.createDiv({ cls: "tasktime-block-scope", text: toTime(stats.from) + "–" + (stats.to === 1440 ? "24:00" : toTime(stats.to))
    + (data.excludeCycleWeekends ? " · Weekends excluded" : " · All days") });
  if (colors && data.cyclePanelMode === "overview" && (data.hideCyclePanel || display.selection)) drawAllocation(details, stats);
  function bindWeek(jump: HTMLElement, first: string, selected: boolean, key: string) {
    jump.onclick = () => {
      display.scroll = root.scrollTop;
      display.lastClick = undefined;
      context.selectDate(selected ? date : first, selected ? undefined : "week");
      const target = jump.getAttribute("data-tt-nav");
      context.contentEl.querySelector<HTMLElement>(target ? '[data-tt-nav="' + target + '"]' : '[data-cycle-week="' + key + '"]')?.focus({ preventScroll: true });
    };
  }
  function bindDate(cell: HTMLElement, day: string, index: number) {
    cell.onkeydown = event => {
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1
        : event.key === "ArrowDown" ? 7 : event.key === "ArrowUp" ? -7 : 0;
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      const target = period.days[index + step];
      if (target) root.querySelector<HTMLElement>('[data-cycle-date="' + target + '"]')?.focus();
    };
    cell.onclick = event => {
      if (day === date && display.selection === "day" && event?.detail && display.lastClick && event.timeStamp - display.lastClick < 400) {
        context.mode = "day";
        display.lastClick = undefined;
      } else {
        display.lastClick = event?.detail ? event.timeStamp : undefined;
        display.scroll = root.scrollTop;
      }
      context.selectDate(day, display.selection === "day" && day === date ? undefined : "day");
      context.contentEl.querySelector<HTMLElement>('[data-cycle-date="' + day + '"]')?.focus({ preventScroll: true });
    };
    bindAllDayTarget(cell, () => ({ date: day, preserveTime: true }),
      task => plugin.moveTaskToDate(task.date, task.id, day));
  }
  const legend = (calendar ? root : details).createDiv({ cls: "tasktime-cycle-calendar-key" });
  legend.createSpan({ cls: "is-today", text: "Today" });
  legend.createSpan({ cls: "has-open", text: "Open tasks" });
  legend.createSpan({ cls: "all-done", text: "All done" });
  if (calendar) {
    drawCycleCalendar(root, context, period, today, display, bindWeek, bindDate);
    return stats;
  }
  const weekly = display.metric === "weekly";
  if (weekly) {
    if (!stats.allocation.some(item => item.tag === display.category)) display.category = undefined;
    drawWeekLegend(root, stats, display, context);
  } else if (display.metric === "categories" && filter === undefined) {
    root.createDiv({ cls: "tasktime-cycle-caption", text: "Each date uses the color of the category with the most scheduled time." });
  }
  const grid = root.createDiv({ cls: "tasktime-cycle-grid" });
  if (weekly) grid.addClass("is-weekly-breakdown");
  const density = period.weeks <= 4 ? "large" : period.weeks <= 8 ? "medium" : period.weeks <= 13 ? "compact" : "dense";
  grid.setAttribute("data-density", density);
  const labels = grid.createDiv({ cls: "tasktime-cycle-weekdays" });
  labels.createSpan({ text: "Wk" });
  const firstFull = period.offset ? 7 - period.offset : 0;
  for (let i = 0; i < 7; i++) labels.createSpan({ text: weekday.format(parseKey(period.days[firstFull + i])) });
  if (!weekly) labels.createSpan({ text: filter !== undefined ? "Hours" : display.metric === "availability" ? "Free" : "Booked", cls: "tasktime-cycle-sum" });
  let month = "";
  let previous: string[] = [];
  for (let week = 0; week < period.weeks; week++) {
    const offset = week * 7 - period.offset;
    const days = period.days.slice(Math.max(0, offset), offset + 7);
    const first = days[0];
    const monthDate = days[Math.floor(days.length / 2)];
    if (month !== monthDate.slice(0, 7)) {
      month = monthDate.slice(0, 7);
      grid.createDiv({ cls: "tasktime-cycle-month", text: monthName.format(parseKey(monthDate)) });
    }
    const number = data.showCycleWeekNumbers ? weekNumber(first, data.weekStartsOn).week : week + 1;
    const row = grid.createDiv({ cls: "tasktime-cycle-row" });
    const selected = display.selection === "week" && days.includes(date);
    if (selected) row.addClass("is-selected-week");
    if (days.includes(today)) row.addClass("is-current-week");
    const range = short.format(parseKey(first)) + " – " + short.format(parseKey(days[days.length - 1]));
    const jump = row.createEl("button", { cls: "tasktime-cycle-week",
      attr: { "aria-label": "Select week " + number + " · " + range, "aria-pressed": String(selected), "data-cycle-week": first } });
    jump.createSpan({ text: String(number).padStart(2, "0") });
    jump.createSpan({ cls: "tasktime-cycle-week-date", text: short.format(parseKey(first)) });
    bindWeek(jump, first, selected, first);
    let total = 0;
    for (let col = 0; col < 7; col++) {
      const day = period.days[offset + col];
      if (!day) { row.createSpan(); continue; }
      const info = stats.rows.get(day)!;
      const status = cycleTaskStatus(plugin, day);
      const amount = filter !== undefined ? info.categories.get(filter) ?? 0
        : display.metric === "availability" ? info.free : info.booked;
      if (info.included) total += amount;
      const tip = [day, measure + " " + hours(amount), status.label,
        display.metric === "availability" ? hours(info.booked) + " scheduled" : hours(info.free) + " available",
        display.metric === "categories" && filter === undefined && info.category && info.categoryMinutes ? info.category + " " + hours(info.categoryMinutes) : "", !info.included ? "Excluded from totals" : ""].filter(Boolean).join(" · ");
      const cell = row.createEl("button", { cls: "tasktime-cycle-cell", attr: { title: tip, "aria-label": tip,
        tabindex: day === date ? "0" : "-1", "aria-pressed": String(display.selection === "day" && day === date), "data-cycle-date": day } });
      if (day < today) cell.addClass("is-past-day");
      if (day === today) cell.setAttribute("aria-current", "date");
      if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
      if (!info.included) cell.addClass("is-excluded");
      const tint = filter !== undefined ? rule?.color ?? "var(--text-muted)" : display.metric === "categories" ? info.color ?? "var(--text-muted)"
        : display.metric === "availability" ? "var(--color-green)" : "var(--interactive-accent)";
      cell.style.setProperty("--tt-tint", tint);
      cell.style.setProperty("--tt-share", display.metric === "weekly" ? "0%" : percent(amount / (stats.to - stats.from)));
      cell.createSpan({ text: String(Number(day.slice(-2))) });
      if (period.weeks <= 8 && amount > 0) cell.createSpan({ cls: "tasktime-cycle-amount", text: hours(amount) });
      if (status.marker) cell.createSpan({ cls: "tasktime-cycle-count " + status.marker });
      bindDate(cell, day, offset + col);
    }
    if (weekly) {
      const summary = drawWeekBar(grid, stats, days, previous, range, display.category, selected);
      bindWeek(summary, first, selected, first);
      previous = days;
    } else row.createSpan({ cls: "tasktime-cycle-sum", text: hours(total), attr: { title: range + " · " + measure + " " + hours(total) } });
  }
  return stats;
}
