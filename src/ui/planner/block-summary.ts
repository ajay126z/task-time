import { viewBlockDuration } from "../../core/config";
import { drawBlockMap } from "./block-map";
import { configuredHours, timeBlockHours, visibleHours } from "../../domain/hours";
import { monthDays } from "../calendar/month";
import { formatClock, formatDuration } from "../../domain/plan";
import { daySlices } from "../../domain/day-slices";
import { plannerTooltip } from "./icon-button";
import type { Activity, TaskTimeData } from "../../core/types";
import { formatBlocks, periodBlocks, periodSchedule } from "../../domain/time-blocks";
import { isWeekend, weekDays } from "../../domain/weekly";

export function drawBlockSummary(root: HTMLElement, mode: "day" | "week" | "month", date: string, today: string,
  nowMin: number, data: TaskTimeData, getPlan: (day: string) => readonly Activity[], displayedDays: string[],
  expanded: boolean, onToggle: (open: boolean) => void) {
  const duration = viewBlockDuration(data, mode);
  if (!duration) return;
  const calendarWeek = mode === "week" && data.weekBlockScope !== "displayed";
  const excludeWeekends = (mode === "month" && data.excludeMonthBlockWeekends)
    || (mode === "week" && data.weekBlockScope === "workweek");
  const period = mode === "month"
    ? monthDays(date, data.weekStartsOn).filter(day => day.slice(0, 7) === date.slice(0, 7))
    : calendarWeek ? weekDays(displayedDays[0], data.weekStartsOn) : displayedDays;
  const days = excludeWeekends ? period.filter(day => !isWeekend(day, data.weekendDays)) : period;
  const hours = timeBlockHours(data, mode);
  if (!days.length || period[period.length - 1] < today) return;
  const plans = new Map(days.map(day => [day, getPlan(day)]));
  const { rows, remaining, available, elapsed, minutes, current, slots, total } =
    periodBlocks(days, today, nowMin, duration, day => plans.get(day) ?? [], hours);
  // The final working day may pass before the end of the calendar period.
  if (!rows.length && !(excludeWeekends && period.includes(today))) return;

  const percent = Math.floor(100 * elapsed / minutes);
  const periodLabel = { day: "Day", week: "Week", month: "Month" }[mode];
  const label = excludeWeekends ? periodLabel + " · Exclude weekends" : calendarWeek ? "Full calendar week" : periodLabel;
  const ordinal = current === null ? `${formatBlocks(total)} blocks` : `Block ${current}/${slots}`;
  const capacity = current === null || slots === total ? "" : ` · ${formatBlocks(total)} blocks of capacity`;
  const scope = mode === "week" && !calendarWeek ? "Displayed days" : label;
  const schedule = periodSchedule(plans.values(), duration, hours);
  const panel = root.createEl("details", { cls: "tasktime-block-panel" });
  const { from, to } = visibleHours(hours);
  const left = formatDuration(minutes - elapsed) + " left";
  panel.open = expanded;
  const group = panel.createEl("summary", { cls: "tasktime-block-summary", attr: { "data-tt-nav": "time-strip" } });
  // A pending sync can replace the panel before the browser delivers its toggle event.
  group.onclick = event => {
    event.preventDefault();
    onToggle(!panel.open);
  };
  group.createSpan({ cls: "tasktime-block-ordinal", text: ordinal });
  group.createEl("progress", { cls: "tasktime-block-progress", attr: {
    max: String(minutes), value: String(elapsed), "aria-label": `${label} elapsed`, "aria-valuetext": `${percent}% elapsed`,
  } });
  group.createSpan({ cls: "tasktime-block-left", text: left });
  const totals = panel.createDiv({ cls: "tasktime-block-totals" });
  totals.createSpan({ cls: "tasktime-block-percent", text: `${percent}% elapsed` });
  const scheduled = "Scheduled " + formatDuration(schedule.scheduledMinutes);
  const free = "Available " + formatDuration(Math.round(available * duration));
  totals.createSpan({ cls: "tasktime-block-scheduled", text: scheduled });
  totals.createSpan({ cls: "tasktime-block-available", text: free });
  group.setAttribute("aria-label", [scope, ordinal + capacity, left, `${percent}% elapsed`, scheduled, free, "Block details"].join(" · "));

  const map = panel.createDiv({ cls: "tasktime-block-map" });
  if (expanded) drawBlockMap(map, plans, rows, today, nowMin, duration, from, to, data.clockFormat);
  const stats = panel.createDiv({ cls: "tasktime-block-stats" });
  const metric = (key: string, title: string, value: string, short: string) => {
    const item = stats.createDiv();
    item.createSpan({ cls: "tasktime-metric-name", text: title });
    item.createSpan({ cls: "tasktime-metric-short", text: short, attr: { "aria-hidden": "true" } });
    item.createEl("strong", { cls: "tasktime-stat-" + key, text: value });
  };
  metric("elapsed", "Elapsed", formatBlocks(elapsed / duration), "Past");
  metric("remaining", "Remaining", formatBlocks(remaining), "Left");
  metric("scheduled", "Scheduled", formatBlocks(schedule.scheduledBlocks), "Booked");
  metric("available", "Available", formatBlocks(available), "Free");
  metric("completed", "Tasks done", schedule.completed + "/" + schedule.tasks, "Done");
  if (current !== null) {
    const start = from + Math.floor((nowMin - from) / duration) * duration;
    const end = Math.min(to, start + duration);
    const endText = end === 1440 && data.clockFormat === "24h" ? "24:00" : formatClock(end, data.clockFormat);
    panel.createDiv({ cls: "tasktime-block-window", text: "Current block · " + formatClock(start, data.clockFormat)
      + "–" + endText + " · " + formatDuration(end - nowMin) + " left" });
  }
  const range = hours?.hideOutsideHours
    ? formatClock(configuredHours(hours).from, data.clockFormat) + "–" + formatClock(configuredHours(hours).to, data.clockFormat)
    : "24 hours";
  panel.createEl("small", { cls: "tasktime-block-scope", text: [scope, range, duration + "m blocks", formatBlocks(total) + " total"].join(" · ") });
  const details = mode === "month" ? [excludeWeekends ? "Hover over a working day for availability." : "Hover over a date for daily availability."] : rows.map(row => `${row.day} · ${formatBlocks(row.available)} free of ${formatBlocks(row.remaining)} left`);
  if (hours?.hideOutsideHours) details.unshift(`Day hours · ${formatClock(configuredHours(hours).from, data.clockFormat)}–${formatClock(configuredHours(hours).to, data.clockFormat)}`);
  plannerTooltip(group, [`${scope} · ${ordinal}${capacity} · ${percent}% elapsed · ${duration}-minute blocks`, ...details].join("\n"));
}

export function drawDaySlices(root: HTMLElement, data: TaskTimeData, plan: Activity[], minute: number | null,
  expanded: boolean, onToggle: (open: boolean) => void) {
  const duration = viewBlockDuration(data, "day");
  if (!duration) return;
  const slices = daySlices(data.daySliceSchedule, plan, duration, minute, timeBlockHours(data, "day"));
  const active = slices.find(slice => slice.current !== null);
  const panel = root.createEl("details", { cls: "tasktime-slices" });
  panel.open = expanded;
  panel.ontoggle = () => { if (panel.isConnected) onToggle(panel.open); };
  panel.createEl("summary", { text: active ? `${active.name} · ${formatBlocks(active.available)} free of ${formatBlocks(active.remaining)} left` : "Day slices" });
  const list = panel.createDiv({ cls: "tasktime-slice-list" });
  for (const slice of slices) {
    const row = list.createDiv({ cls: "tasktime-slice" });
    if (slice === active) row.setAttribute("aria-current", "time");
    row.createSpan({ text: slice.name });
    const past = minute !== null && slice.end <= minute;
    row.createSpan({ text: past ? "Elapsed" : `${formatBlocks(slice.available)} free of ${formatBlocks(slice.remaining)} left` });
    const range = slice.total ? `Blocks ${slice.first}–${slice.last}` : "No block starts here";
    row.createEl("small", { text: `${formatClock(slice.start, data.clockFormat)}–${formatClock(slice.end, data.clockFormat)} · ${range}` });
  }
}
