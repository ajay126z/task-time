import { viewBlockDuration } from "../../core/config";
import { configuredHours, timeBlockHours } from "../../domain/hours";
import { monthDays } from "../calendar/month";
import { formatClock } from "../../domain/plan";
import { daySlices } from "../../domain/day-slices";
import { setTooltip } from "obsidian";
import type { Activity, TaskTimeData } from "../../core/types";
import { formatBlocks, periodBlocks } from "../../domain/time-blocks";
import { isWeekend, weekDays } from "../../domain/weekly";

export function drawBlockSummary(root: HTMLElement, mode: "day" | "week" | "month", date: string, today: string,
  nowMin: number, data: TaskTimeData, getPlan: (day: string) => readonly Activity[], displayedDays: string[]) {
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
  const { rows, remaining, available, elapsed, minutes, current, slots, total } = periodBlocks(days, today, nowMin, duration, getPlan, hours);
  // The final working day may pass before the end of the calendar period.
  if (!rows.length && !(excludeWeekends && period.includes(today))) return;

  const percent = Math.floor(100 * elapsed / minutes);
  const periodLabel = { day: "Day", week: "Week", month: "Month" }[mode];
  const label = excludeWeekends ? periodLabel + " · Exclude weekends" : calendarWeek ? "Full calendar week" : periodLabel;
  const ordinal = current === null ? `${formatBlocks(total)} blocks` : `Block ${current}/${slots}`;
  const capacity = current === null || slots === total ? "" : ` · ${formatBlocks(total)} blocks of capacity`;
  const group = root.createDiv({ cls: "tasktime-block-summary", attr: {
    role: "group", "aria-label": `${label} · ${ordinal}${capacity} · ${duration}-minute blocks`,
  } });
  group.createSpan({ cls: "tasktime-block-ordinal", text: ordinal });
  group.createEl("progress", { cls: "tasktime-block-progress", attr: {
    max: String(minutes), value: String(elapsed), "aria-label": `${label} elapsed`, "aria-valuetext": `${percent}% elapsed`,
  } });
  group.createSpan({ cls: "tasktime-block-percent", text: `${percent}%` });
  group.createSpan({ cls: "tasktime-block-free", text: `${formatBlocks(available)} free` });
  group.createSpan({ cls: "tasktime-block-left", text: `${formatBlocks(remaining)} left · ${duration}m` });
  const scope = mode === "week" && !calendarWeek ? "Displayed days" : label;
  const details = mode === "month" ? [excludeWeekends ? "Hover over a working day for availability." : "Hover over a date for daily availability."] : rows.map(row => `${row.day} · ${formatBlocks(row.available)} free of ${formatBlocks(row.remaining)} left`);
  if (hours?.hideOutsideHours) details.unshift(`Day hours · ${formatClock(configuredHours(hours).from, data.clockFormat)}–${formatClock(configuredHours(hours).to, data.clockFormat)}`);
  setTooltip(group, [`${scope} · ${ordinal}${capacity} · ${percent}% elapsed · ${duration}-minute blocks`, ...details].join("\n"));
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
