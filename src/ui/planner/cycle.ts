import { drawCycleCalendar, cycleTaskStatus } from "./cycle-calendar";
import { cycleStats, type cyclePeriod } from "../../domain/cycle";
import { formatDuration, parseKey, toTime } from "../../domain/plan";
import { formatBlocks } from "../../domain/time-blocks";
import { isWeekend, weekNumber } from "../../domain/weekly";
import { bindAllDayTarget } from "../calendar/all-day-drag";
import { drawAllocation } from "./cycle-panel";
import type { PlannerContext } from "./context";

export interface CycleDisplay {
  metric: "workload" | "availability" | "categories";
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

export function drawCycle(root: HTMLElement, context: PlannerContext, period: ReturnType<typeof cyclePeriod>,
  today: string, now: number, display: CycleDisplay) {
  const { plugin, date } = context;
  const data = plugin.data;
  const stats = cycleStats(period.days, data, today, now, day => plugin.getPlan(day));
  const colors = data.activityColorsEnabled && data.activityColors.length > 0;
  if (!colors && display.metric === "categories") display.metric = "workload";
  const panel = root.createDiv({ cls: "tasktime-cycle-overview" });
  const head = panel.createDiv({ cls: "tasktime-cycle-head" });
  const year = period.start.slice(0, 4) === period.end.slice(0, 4) ? period.end.slice(0, 4)
    : period.start.slice(0, 4) + "–" + period.end.slice(0, 4);
  head.createEl("strong", { text: year + " · " + period.days.length + " days" });
  const calendar = data.cycleLayout === "calendar";
  if (!calendar) {
    const metric = head.createEl("select", { attr: { "aria-label": "Cycle visualization" } });
    metric.createEl("option", { value: "workload", text: "Workload" });
    metric.createEl("option", { value: "availability", text: "Availability" });
    if (colors) metric.createEl("option", { value: "categories", text: "Categories" });
    metric.value = display.metric;
    metric.onchange = () => {
      display.metric = metric.value === "availability" || metric.value === "categories" ? metric.value : "workload";
      display.reveal = true;
      context.render();
      context.contentEl.querySelector<HTMLSelectElement>(".tasktime-cycle-head select")?.focus({ preventScroll: true });
    };
  }
  const current = period.days.indexOf(today);
  const remaining = period.days.filter(day => day >= today).length;
  const progress = current < 0 ? (today < period.start ? 0 : 1) : (current + now / 1440) / period.days.length;
  const status = current < 0 ? (progress ? "Finished" : "Upcoming")
    : "Week " + (1 + Math.floor((period.offset + current) / 7)) + " of " + period.weeks;
  const summary = panel.createEl("details", { cls: "tasktime-cycle-stats" });
  summary.open = display.expanded;
  summary.ontoggle = () => { display.expanded = summary.open; };
  const title = summary.createEl("summary");
  title.createSpan({ text: status + " · " + hours(stats.futureFree) + " available" });
  if (current >= 0) title.createSpan({ cls: "tasktime-cycle-left", text: remaining === 1 ? "Last day" : remaining + " days left" });
  const bar = title.createEl("progress", { attr: { max: "1", value: String(progress), "aria-label": "Cycle elapsed" } });
  bar.title = percent(progress) + " elapsed";
  const totals = summary.createDiv({ cls: "tasktime-cycle-totals" });
  for (const [label, amount] of [["Capacity", stats.capacity], ["Scheduled", stats.scheduled],
    ["Unplanned", stats.unplanned], ["Future free", stats.futureFree]] as const) {
    const box = totals.createDiv();
    box.createSpan({ text: label });
    box.createEl("strong", { text: hours(amount) });
  }
  summary.createDiv({ cls: "tasktime-hint", text: toTime(stats.from) + "–" + (stats.to === 1440 ? "24:00" : toTime(stats.to))
    + (data.excludeCycleWeekends ? " · Weekends excluded" : " · All days") });
  if (colors && (data.hideCyclePanel || display.selection)) drawAllocation(summary, stats);
  if (data.timeBlocksEnabled && data.showCycleBlocks) {
    const blocks = stats.blocks;
    const prefix = blocks.current === null ? "" : "Block " + blocks.current + "/" + blocks.slots + " · ";
    panel.createDiv({ cls: "tasktime-cycle-blocks", text: prefix + formatBlocks(blocks.total) + " blocks · "
      + formatBlocks(stats.reserved) + " reserved · " + formatBlocks(blocks.available) + " available" });
  }
  if (!calendar && display.metric === "categories") {
    const key = panel.createDiv({ cls: "tasktime-cycle-key" });
    for (const item of stats.allocation) {
      const label = key.createSpan({ text: item.name });
      if (item.color) label.style.setProperty("--tt-tint", item.color);
    }
  }
  function bindWeek(jump: HTMLElement, first: string, selected: boolean, key: string) {
    jump.onclick = () => {
      display.scroll = root.scrollTop;
      display.lastClick = undefined;
      context.selectDate(selected ? date : first, selected ? undefined : "week");
      context.contentEl.querySelector<HTMLElement>('[data-cycle-week="' + key + '"]')?.focus({ preventScroll: true });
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
  const legend = root.createDiv({ cls: "tasktime-cycle-calendar-key" });
  legend.createSpan({ cls: "is-today", text: "Today" });
  legend.createSpan({ cls: "has-open", text: "Open tasks" });
  legend.createSpan({ cls: "all-done", text: "All done" });
  if (calendar) {
    drawCycleCalendar(root, context, period, today, display, bindWeek, bindDate);
    return stats;
  }
  const grid = root.createDiv({ cls: "tasktime-cycle-grid" });
  const density = period.weeks <= 4 ? "large" : period.weeks <= 8 ? "medium" : period.weeks <= 13 ? "compact" : "dense";
  grid.setAttribute("data-density", density);
  const labels = grid.createDiv({ cls: "tasktime-cycle-weekdays" });
  labels.createSpan({ text: "Wk" });
  const firstFull = period.offset ? 7 - period.offset : 0;
  for (let i = 0; i < 7; i++) labels.createSpan({ text: weekday.format(parseKey(period.days[firstFull + i])) });
  labels.createSpan({ text: display.metric === "availability" ? "Free" : "Total", cls: "tasktime-cycle-sum" });
  let month = "";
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
      const amount = display.metric === "availability" ? info.free : info.booked;
      if (info.included) total += amount;
      const tip = [day, status.label, hours(info.booked) + " scheduled", hours(info.free) + " available",
        info.category, !info.included ? "Excluded from totals" : ""].filter(Boolean).join(" · ");
      const cell = row.createEl("button", { cls: "tasktime-cycle-cell", attr: { title: tip, "aria-label": tip,
        tabindex: day === date ? "0" : "-1", "aria-pressed": String(display.selection === "day" && day === date), "data-cycle-date": day } });
      if (day < today) cell.addClass("is-past-day");
      if (day === today) cell.setAttribute("aria-current", "date");
      if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
      if (!info.included) cell.addClass("is-excluded");
      const tint = display.metric === "categories" ? info.color ?? "var(--text-muted)"
        : display.metric === "availability" ? "var(--color-green)" : "var(--interactive-accent)";
      cell.style.setProperty("--tt-tint", tint);
      cell.style.setProperty("--tt-share", percent(amount / (stats.to - stats.from)));
      cell.createSpan({ text: String(Number(day.slice(-2))) });
      if (period.weeks <= 8 && amount > 0) cell.createSpan({ cls: "tasktime-cycle-amount", text: hours(amount) });
      if (status.marker) cell.createSpan({ cls: "tasktime-cycle-count " + status.marker });
      bindDate(cell, day, offset + col);
    }
    row.createSpan({ cls: "tasktime-cycle-sum", text: hours(total), attr: { title: range + " · " + hours(total) } });
  }
  if (display.metric !== "categories") {
    const scale = root.createDiv({ cls: "tasktime-cycle-scale" });
    scale.createSpan({ text: "Less" });
    for (const fill of [0, 25, 50, 75, 100]) {
      const sample = scale.createSpan();
      sample.style.setProperty("--tt-share", fill + "%");
      if (display.metric === "availability") sample.style.setProperty("--tt-tint", "var(--color-green)");
    }
    scale.createSpan({ text: "More" });
  }
  return stats;
}
