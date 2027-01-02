import { mobileUI, compactHours } from "../mobile";
import { categoryLabel } from "../../domain/activity-colors";
import { flattenGroups, categoryGroups, groupMinutes } from "../../domain/category-groups";
import { blockPosition, drawTimeBreakdown, stripTime } from "./time-strip";
import { drawCycleCalendar, drawCycleDots, cycleTaskStatus } from "./cycle-calendar";
import { cycleStats, type cyclePeriod } from "../../domain/cycle";
import { addDays, formatDuration, parseKey, toTime } from "../../domain/plan";
import { formatBlocks } from "../../domain/time-blocks";
import { isWeekend, weekNumber } from "../../domain/weekly";
import { bindAllDayTarget } from "../calendar/all-day-drag";
import { iconButton } from "./icon-button";
import { normalizeBlockRange } from "../../core/config";
import { clearCycleSelection, drawAllocation } from "./cycle-panel";
import { drawWeekBar, drawWeekLegend } from "./cycle-weekly";
import type { PlannerContext } from "./context";

export interface CycleDisplay {
  metric: "workload" | "availability" | "categories" | "weekly";
  category?: string;
  openGroups?: Set<string>;
  expanded: boolean;
  scroll?: number;
  lastClick?: number;
  weekClick?: { first: string; time: number };
  selection?: "day" | "week";
  resetPanel?: boolean;
  reveal?: boolean;
}
const short = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
const monthName = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const hours = (minutes: number) => formatDuration(minutes).replace("hr", "h");
const percent = (value: number) => Math.round(100 * value) + "%";

export function drawCycleTabs(controls: HTMLElement, context: PlannerContext, display: CycleDisplay) {
  const { plugin, insights } = context;
  const data = plugin.data;
  const views = controls.querySelector<HTMLElement>(".tasktime-cycle-views") ?? controls.createDiv({ cls: "tasktime-cycle-views tasktime-mode-switch", attr: { role: "group", "aria-label": "Cycle details" } });
  for (const [key, label] of [["overview", "Overview"], ["tasks", "Tasks"]] as const) {
    const active = !insights?.open && !data.hideCyclePanel && data.cyclePanelMode === key;
    const cls = "tasktime-cycle-mode-" + key;
    const button = views.querySelector<HTMLButtonElement>("." + cls) ??
      views.createEl("button", { cls, text: label, attr: { "data-tt-nav": "cycle-" + key } });
    button.setAttribute("aria-pressed", String(active));
    button.onclick = () => {
      if (active) {
        if (key === "overview" && display.selection) clearCycleSelection(context, display);
        return;
      }
      data.cyclePanelMode = key;
      data.hideCyclePanel = false;
      display.lastClick = undefined;
      display.weekClick = undefined;
      if (insights?.open) insights.toggle();
      else context.render();
      void plugin.persist();
    };
  }
  const existing = views.querySelector<HTMLButtonElement>(".tasktime-cycle-mode-insights");
  controls.classList.toggle("tasktime-with-insights", !!(data.timeInsightsEnabled && insights));
  if (data.timeInsightsEnabled && insights) {
    const button = existing ?? views.createEl("button", { cls: "tasktime-cycle-mode-insights", text: "Insights",
      attr: { "aria-label": "Time insights", "data-tt-nav": "cycle-insights" } });
    button.setAttribute("aria-pressed", String(insights.open));
    button.onclick = () => { if (!insights.open) insights.toggle(); };
  } else if (existing) views.removeChild(existing);
}

function calculationControls(details: HTMLElement, context: PlannerContext) {
  const { plugin } = context;
  const data = plugin.data;
  const group = details.createDiv({ cls: "tasktime-cycle-calculations", attr: { role: "group", "aria-label": "Cycle calculations" } });
  if (data.dayHoursEnabled) {
    const range = group.createEl("select", { cls: "dropdown", attr: { "aria-label": "Cycle calculation range", "data-tt-nav": "cycle-range" } });
    for (const [value, text] of [["calendar", "Follow calendar"], ["day-hours", "Day hours only"], ["full-day", "All 24 hours"]]) {
      range.createEl("option", { value, text });
    }
    range.value = data.cycleRange;
    range.onchange = () => {
      data.cycleRange = normalizeBlockRange(range.value);
      void plugin.persist();
    };
  }
  const toggle = (name: string, key: string, enabled: boolean, change: () => void) => {
    const button = group.createEl("button", { text: name, attr: { "aria-pressed": String(enabled), "data-tt-nav": key } });
    button.onclick = () => { change(); void plugin.persist(); };
  };
  toggle("Weekends", "cycle-weekends", !data.excludeCycleWeekends, () => { data.excludeCycleWeekends = !data.excludeCycleWeekends; });
  if (data.timeBlocksEnabled) toggle("Cycle blocks", "cycle-blocks", data.showCycleBlocks, () => { data.showCycleBlocks = !data.showCycleBlocks; });
}

export function drawCycle(root: HTMLElement, header: HTMLElement, context: PlannerContext, period: ReturnType<typeof cyclePeriod>,
  today: string, now: number, display: CycleDisplay) {
  const { plugin, date } = context;
  const data = plugin.data;
  // Share one snapshot per date across the strip, date markers and Overview.
  const plans = new Map(period.days.map(day => [day, plugin.getPlan(day)]));
  const totals = cycleStats(period.days, data, today, now, day => plans.get(day)!);
  const statuses = new Map(period.days.map(day => [day, cycleTaskStatus(plugin,
    [...plans.get(day)!, ...plugin.getAllDay(day)], totals.rows.get(day)!.categories)]));
  const stats = { ...totals, statuses };
  const colors = data.activityColorsEnabled && data.activityColors.length > 0;
  if (!colors && (display.metric === "categories" || display.metric === "weekly")) display.metric = "workload";
  const calendar = data.cycleLayout === "calendar";
  const monthly = data.cyclePeriod === "month";
  const summary = header.querySelector<HTMLDetailsElement>(".tasktime-cycle-stats") ??
    header.createEl("details", { cls: "tasktime-block-panel tasktime-cycle-stats" });
  const controls = header.querySelector<HTMLElement>(".tasktime-cycle-head") ?? header.createDiv({ cls: "tasktime-cycle-head" });
  drawCycleTabs(controls, context, display);
  const picker = controls.querySelector<HTMLSelectElement>(".tasktime-cycle-metric");
  if (calendar && picker) controls.removeChild(picker);
  if (!calendar) {
    const metric = picker ?? controls.createEl("select", { cls: "tasktime-cycle-metric dropdown", attr: {
      "aria-label": "Cycle visualization", "data-tt-nav": "cycle-metric",
    } });
    const choices = colors ? "time-and-categories" : "time";
    if (metric.getAttribute("data-choices") !== choices) {
      metric.setAttribute("data-choices", choices);
      metric.empty();
      const time = colors ? metric.createEl("optgroup", { attr: { label: "Time" } }) : metric;
      time.createEl("option", { value: "workload", text: "Workload" });
      time.createEl("option", { value: "availability", text: "Availability" });
      if (colors) {
        const comparison = metric.createEl("optgroup", { attr: { label: "Compare categories" } });
        comparison.createEl("option", { value: "weekly", text: "Weekly distribution" });
        comparison.createEl("option", { value: "categories", text: "Dominant category" });
      }
    }
    if (metric.value !== display.metric) metric.value = display.metric;
    metric.title = display.metric === "categories" ? "Each date shows the category with the most scheduled time." : "";
    metric.onchange = () => {
      const value = metric.value;
      display.category = undefined;
      display.metric = value === "workload" || value === "availability" || value === "weekly" ? value : "categories";
      context.render();
    };
  }
  const hide = controls.querySelector<HTMLButtonElement>(".tasktime-cycle-hide");
  if (data.hideCyclePanel) {
    if (hide) controls.removeChild(hide);
  } else if (!hide) {
    const button = iconButton(controls, mobileUI(root.ownerDocument) ? "panel-bottom-close" : "panel-right-close", "Hide details panel", () => {
      display.lastClick = undefined;
      display.weekClick = undefined;
      data.hideCyclePanel = true;
      void plugin.persist();
    });
    button.addClass("tasktime-cycle-hide");
  }
  const range = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" });
  const dates = range.formatRange(parseKey(period.start), parseKey(period.end));
  const current = period.days.indexOf(today);
  const blocks = data.timeBlocksEnabled && data.showCycleBlocks ? stats.blocks : undefined;
  const elapsed = blocks ? blocks.elapsed / Math.max(1, blocks.minutes)
    : current < 0 ? (today < period.start ? 0 : 1) : (current + now / 1440) / period.days.length;
  const ordinal = blocks ? blockPosition(blocks)
    : current < 0 ? (elapsed ? "Finished" : "Upcoming") : "Week " + (1 + Math.floor((period.offset + current) / 7)) + "/" + period.weeks;
  const left = stripTime(stats.futureFree) + " available";
  if (summary.open !== display.expanded) summary.open = display.expanded;
  const title = summary.querySelector<HTMLElement>(".tasktime-block-summary") ??
    summary.createEl("summary", { cls: "tasktime-block-summary", attr: { "data-tt-nav": "time-strip" } });
  title.onclick = event => {
    event.preventDefault();
    display.expanded = summary.open = !summary.open;
  };
  title.setAttribute("aria-description", dates + " · " + percent(elapsed) + " elapsed");
  const count = title.querySelector(".tasktime-block-ordinal") ?? title.createSpan({ cls: "tasktime-block-ordinal" });
  const progress = title.querySelector(".tasktime-block-progress") ??
    title.createEl("progress", { cls: "tasktime-block-progress", attr: { max: "1", "aria-hidden": "true" } });
  const remaining = title.querySelector(".tasktime-block-left") ?? title.createSpan({ cls: "tasktime-block-left" });
  if (count.textContent !== ordinal) count.textContent = ordinal;
  if (progress.getAttribute("value") !== String(elapsed)) progress.setAttribute("value", String(elapsed));
  if (remaining.textContent !== left) remaining.textContent = left;
  const details = summary.querySelector<HTMLElement>(".tasktime-cycle-breakdown") ??
    summary.createDiv({ cls: "tasktime-cycle-breakdown" });
  details.empty();
  details.createEl("strong", { text: dates + " · " + percent(elapsed) + " elapsed" });
  drawTimeBreakdown(details, stats.blocks, stats.scheduled, stats.futureFree);
  if (blocks) {
    details.createDiv({ cls: "tasktime-cycle-blocks", text: data.cycleBlockDuration + "m blocks · " + formatBlocks(blocks.total)
      + " total · " + formatBlocks(stats.reserved) + " reserved · " + formatBlocks(blocks.available) + " available" });
  }
  details.createDiv({ cls: "tasktime-block-scope", text: toTime(stats.from) + "–" + (stats.to === 1440 ? "24:00" : toTime(stats.to))
    + (data.excludeCycleWeekends ? " · Weekends excluded" : " · All days") });
  calculationControls(details, context);
  if (colors && data.cyclePanelMode === "overview" && (data.hideCyclePanel || display.selection)) drawAllocation(details, stats, undefined, undefined, "Cycle", display, period.offset);
  function bindWeek(jump: HTMLElement, first: string, selected: boolean, key: string) {
    jump.onclick = event => {
      if (event?.detail && display.weekClick?.first === first && event.timeStamp - display.weekClick.time < 400) {
        display.weekClick = undefined;
        context.mode = "week";
        context.selectDate(first);
        return;
      }
      display.weekClick = event?.detail ? { first, time: event.timeStamp } : undefined;
      display.scroll = root.scrollTop;
      display.lastClick = undefined;
      if (selected && !data.hideCyclePanel) clearCycleSelection(context, display);
      else context.selectDate(selected ? date : first, "week");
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
      const target = addDays(day, step);
      if (monthly || !period.days[index + step]) context.selectDate(target, "day");
      context.contentEl.querySelector<HTMLElement>('[data-cycle-date="' + target + '"]')?.focus();
    };
    cell.onclick = event => {
      display.weekClick = undefined;
      if (day === context.date && display.selection === "day" && event?.detail && display.lastClick && event.timeStamp - display.lastClick < 400) {
        context.mode = "day";
        display.lastClick = undefined;
      } else {
        display.lastClick = event?.detail ? event.timeStamp : undefined;
        display.scroll = root.scrollTop;
      }
      if (context.mode === "cycle" && !data.hideCyclePanel && display.selection === "day" && day === context.date) {
        clearCycleSelection(context, display);
      } else context.selectDate(day, "day");
      context.contentEl.querySelector<HTMLElement>('[data-cycle-date="' + day + '"]')?.focus({ preventScroll: true });
    };
    bindAllDayTarget(cell, () => ({ date: day, preserveTime: true }),
      task => plugin.moveTaskToDate(task.date, task.id, day));
  }
  const blockLabels = new Map(blocks?.rows.map(row => [row.day, " · " + formatBlocks(row.available)
    + " free of " + formatBlocks(row.remaining) + " remaining " + row.duration + "-minute blocks"]));
  const legend = (calendar ? root : details).createDiv({ cls: "tasktime-cycle-calendar-key" });
  legend.createSpan({ cls: "is-today", text: "Today" });
  legend.createSpan({ cls: "has-open", text: "Open tasks" });
  legend.createSpan({ cls: "all-done", text: "All done" });
  if (calendar) {
    drawCycleCalendar(root, context, period, today, display, stats.rows, statuses, blockLabels, bindWeek, bindDate);
    return stats;
  }
  const weekly = display.metric === "weekly";
  const phone = mobileUI(root.ownerDocument);
  // Keep the selected filter reachable on a period with no matching bookings.
  if (weekly && display.category !== undefined && !stats.filters.some(item => item.tag === display.category)) {
    const path = display.category.replace("/*", "");
    const rule = stats.rules.find(item => item.tag === path);
    if (rule || !path) {
      const empty = { tag: path, name: rule ? categoryLabel(rule) : "Uncategorized", color: rule?.color, minutes: 0 };
      stats.groups = categoryGroups([...stats.allocation, empty], stats.rules);
      stats.filters = flattenGroups(stats.groups);
    }
  }
  const filter = weekly ? stats.filters.find(item => item.tag === display.category) : undefined;
  if (!filter) display.category = undefined;
  const measure = filter?.name ?? (display.metric === "availability" ? "Available" : "Scheduled");
  const grid = root.createDiv({ cls: "tasktime-cycle-grid" });
  if (filter) grid.addClass("is-category-filtered");
  if (data.hideCycleWeekNumbers) grid.addClass("without-weeks");
  if (weekly) grid.addClass("is-weekly-breakdown");
  const density = period.weeks <= 4 ? "large" : period.weeks <= 8 ? "medium" : period.weeks <= 13 ? "compact" : "dense";
  grid.setAttribute("data-density", density);
  const ruler = weekly ? grid.createDiv({ cls: "tasktime-cycle-ruler" }) : grid;
  if (weekly) drawWeekLegend(ruler, stats, display, context);
  const labels = ruler.createDiv({ cls: "tasktime-cycle-weekdays" });
  labels.createSpan({ text: "Wk" });
  const firstFull = period.offset ? 7 - period.offset : 0;
  for (let i = 0; i < 7; i++) labels.createSpan({ text: weekday.format(parseKey(period.days[firstFull + i])) });
  if (!weekly) labels.createSpan({ text: display.metric === "availability" ? "Free" : "Booked", cls: "tasktime-cycle-sum" });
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
      attr: { title: range, "aria-label": "Select week " + number + " · " + range, "aria-pressed": String(selected), "data-cycle-week": first } });
    jump.createSpan({ text: String(number).padStart(2, "0") });
    bindWeek(jump, first, selected, first);
    let total = 0;
    for (let col = 0; col < 7; col++) {
      const day = period.days[offset + col];
      if (!day) { row.createSpan(); continue; }
      const info = stats.rows.get(day)!;
      const status = statuses.get(day)!;
      const amount = filter ? groupMinutes(filter, info.categories)
        : display.metric === "availability" ? info.free : info.booked;
      if (info.included) total += amount;
      const tip = [day, measure + " " + hours(amount), status.label,
        display.metric === "availability" ? hours(info.booked) + " scheduled" : hours(info.free) + " available",
        display.metric === "categories" && info.category && info.categoryMinutes ? info.category + " " + hours(info.categoryMinutes) : "", !info.included ? "Excluded from totals" : ""].filter(Boolean).join(" · ") + (blockLabels.get(day) ?? "");
      const cell = row.createEl("button", { cls: "tasktime-cycle-cell", attr: { title: tip, "aria-label": tip,
        tabindex: day === date ? "0" : "-1", "aria-pressed": String(display.selection === "day" && day === date), "data-cycle-date": day } });
      if (day < today) cell.addClass("is-past-day");
      if (day === today) cell.setAttribute("aria-current", "date");
      if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
      if (!info.included) cell.addClass("is-excluded");
      const tint = filter ? filter.color ?? "var(--text-muted)" : display.metric === "categories" ? info.color ?? "var(--text-muted)"
        : display.metric === "availability" ? "var(--color-green)" : "var(--interactive-accent)";
      cell.style.setProperty("--tt-tint", tint);
      cell.style.setProperty("--tt-share", weekly && !filter ? "0%" : percent(amount / (stats.to - stats.from)));
      cell.createSpan({ text: String(Number(day.slice(-2))) });
      if ((phone || filter || period.weeks <= 8) && amount > 0) {
        cell.createSpan({ cls: "tasktime-cycle-amount", text: hours(amount) });
        cell.createSpan({ cls: "tasktime-cycle-compact-hours",
          text: compactHours(amount), attr: { "aria-hidden": "true" } });
      }
      if (status.marker) cell.createSpan({ cls: "tasktime-cycle-count " + status.marker });
      if (!filter) drawCycleDots(cell, status.colors);
      else if (amount && data.showCycleActivityDots) drawCycleDots(cell, [tint]);
      bindDate(cell, day, offset + col);
    }
    if (weekly) {
      const summary = drawWeekBar(grid, stats, days, previous, range, display.category, selected, data.hideCycleWeekNumbers ? undefined : jump);
      bindWeek(summary, first, selected, first);
      previous = days;
    } else row.createSpan({ cls: "tasktime-cycle-sum", text: hours(total), attr: { title: range + " · " + measure + " " + hours(total) } });
  }
  return stats;
}
