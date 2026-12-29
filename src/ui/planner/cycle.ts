import { cycleStats, type cyclePeriod } from "../../domain/cycle";
import { formatDuration, parseKey, toTime } from "../../domain/plan";
import { formatBlocks } from "../../domain/time-blocks";
import { isWeekend, weekNumber } from "../../domain/weekly";
import { bindAllDayTarget } from "../calendar/all-day-drag";
import type { PlannerContext } from "./context";

export interface CycleDisplay {
  metric: "workload" | "availability" | "categories";
  expanded: boolean;
  scroll?: number;
  lastClick?: number;
}
const short = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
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
  const year = period.start.slice(0, 4) === period.end.slice(0, 4) ? "" : " " + period.start.slice(0, 4);
  const range = short.format(parseKey(period.start)) + year + " – " + short.format(parseKey(period.end)) + " " + period.end.slice(0, 4);
  head.createEl("strong", { text: range });
  const metric = head.createEl("select", { attr: { "aria-label": "Cycle visualization" } });
  metric.createEl("option", { value: "workload", text: "Workload" });
  metric.createEl("option", { value: "availability", text: "Availability" });
  if (colors) metric.createEl("option", { value: "categories", text: "Categories" });
  metric.value = display.metric;
  metric.onchange = () => {
    display.metric = metric.value === "availability" || metric.value === "categories" ? metric.value : "workload";
    context.render();
    context.contentEl.querySelector<HTMLSelectElement>(".tasktime-cycle-head select")?.focus();
  };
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
  if (colors) for (const item of stats.allocation) {
    const row = summary.createDiv({ cls: "tasktime-cycle-allocation" });
    row.createSpan({ text: item.name });
    const line = row.createDiv();
    line.style.setProperty("--tt-share", percent(item.minutes / stats.scheduled));
    if (item.color) line.style.setProperty("--tt-tint", item.color);
    row.createSpan({ text: hours(item.minutes) });
  }
  if (data.timeBlocksEnabled && data.showCycleBlocks) {
    const blocks = stats.blocks;
    const prefix = blocks.current === null ? "" : "Block " + blocks.current + "/" + blocks.slots + " · ";
    panel.createDiv({ cls: "tasktime-cycle-blocks", text: prefix + formatBlocks(blocks.total) + " blocks · "
      + formatBlocks(stats.reserved) + " reserved · " + formatBlocks(blocks.available) + " available" });
  }
  if (display.metric === "categories") {
    const key = panel.createDiv({ cls: "tasktime-cycle-key" });
    for (const item of stats.allocation) {
      const label = key.createSpan({ text: item.name });
      if (item.color) label.style.setProperty("--tt-tint", item.color);
    }
  }
  const grid = root.createDiv({ cls: "tasktime-cycle-grid" });
  const labels = grid.createDiv({ cls: "tasktime-cycle-weekdays" });
  labels.createSpan({ text: "Wk" });
  const firstFull = period.offset ? 7 - period.offset : 0;
  for (let i = 0; i < 7; i++) labels.createSpan({ text: weekday.format(parseKey(period.days[firstFull + i])) });
  for (let week = 0; week < period.weeks; week++) {
    const offset = week * 7 - period.offset;
    const first = period.days[Math.max(0, offset)];
    const number = data.showCycleWeekNumbers ? weekNumber(first, data.weekStartsOn).week : week + 1;
    const row = grid.createDiv({ cls: "tasktime-cycle-row" });
    if (current >= 0 && current >= offset && current < offset + 7) row.addClass("is-current-week");
    const jump = row.createEl("button", { text: String(number).padStart(2, "0"), cls: "tasktime-cycle-week",
      attr: { "aria-label": "Open week containing " + first } });
    jump.onclick = () => { context.mode = "week"; context.selectDate(first); };
    for (let col = 0; col < 7; col++) {
      const day = period.days[offset + col];
      if (!day) { row.createSpan(); continue; }
      const info = stats.rows.get(day)!;
      const count = info.count + plugin.getAllDay(day).length;
      const amount = display.metric === "availability" ? info.free : info.booked;
      const tip = [day, count + " entries", hours(info.booked) + " scheduled", hours(info.free) + " available",
        info.category, !info.included ? "Excluded from totals" : ""].filter(Boolean).join(" · ");
      const cell = row.createEl("button", { cls: "tasktime-cycle-cell", attr: { title: tip, "aria-label": tip,
        tabindex: day === date ? "0" : "-1", "aria-pressed": String(day === date), "data-cycle-date": day } });
      if (day === today) cell.setAttribute("aria-current", "date");
      if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
      if (!info.included) cell.addClass("is-excluded");
      const tint = display.metric === "categories" ? info.color ?? "var(--text-muted)"
        : display.metric === "availability" ? "var(--color-green)" : "var(--interactive-accent)";
      cell.style.setProperty("--tt-tint", tint);
      cell.style.setProperty("--tt-share", percent(amount / (stats.to - stats.from)));
      cell.createSpan({ text: day.endsWith("-01") || day === period.start ? short.format(parseKey(day)) : String(Number(day.slice(-2))) });
      if (count) cell.createSpan({ cls: "tasktime-cycle-count", text: String(count), attr: { title: count + " entries" } });
      cell.onkeydown = event => {
        if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
        const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1
          : event.key === "ArrowDown" ? 7 : event.key === "ArrowUp" ? -7 : 0;
        if (!step) return;
        event.preventDefault();
        event.stopPropagation();
        const target = period.days[offset + col + step];
        if (target) grid.querySelector<HTMLElement>('[data-cycle-date="' + target + '"]')?.focus();
      };
      cell.onclick = event => {
        if (day === date && event?.detail && display.lastClick && event.timeStamp - display.lastClick < 400) {
          context.mode = "day";
          display.lastClick = undefined;
        } else {
          display.lastClick = event?.detail ? event.timeStamp : undefined;
          display.scroll = root.scrollTop;
        }
        context.selectDate(day);
        context.contentEl.querySelector<HTMLElement>('[data-cycle-date="' + day + '"]')?.focus({ preventScroll: true });
      };
      bindAllDayTarget(cell, () => ({ date: day, preserveTime: true }),
        task => plugin.moveTaskToDate(task.date, task.id, day));
    }
  }
}
