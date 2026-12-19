import { viewBlockDuration } from "../../core/config";
import { timeBlockHours } from "../../domain/hours";
import { monthDays } from "../calendar/month";
import { formatClock } from "../../domain/plan";
import { daySlices } from "../../domain/day-slices";
import { setTooltip } from "obsidian";
import type { Activity, TaskTimeData } from "../../core/types";
import { periodBlocks } from "../../domain/time-blocks";
import { isWeekend, weekDays } from "../../domain/weekly";

export function drawBlockSummary(root: HTMLElement, mode: "day" | "week" | "month", date: string, today: string,
  nowMin: number, data: TaskTimeData, getPlan: (day: string) => readonly Activity[], displayedDays: string[]) {
  const duration = viewBlockDuration(data, mode);
  if (!duration) return;
  const weekdaysOnly = mode === "month" && data.excludeMonthBlockWeekends;
  const fullWeek = mode === "week" && data.weekBlockScope === "full-week";
  const days = mode === "month"
    ? monthDays(date, data.weekStartsOn).filter(day => day.slice(0, 7) === date.slice(0, 7) && (!weekdaysOnly || !isWeekend(day)))
    : fullWeek ? weekDays(displayedDays[0], data.weekStartsOn) : displayedDays;
  const hours = timeBlockHours(data, mode);
  const { rows, remaining, available, elapsed, minutes, current, total } = periodBlocks(days, today, nowMin, duration, getPlan, hours);
  // Keep the completed strip visible if the current month ends on a weekend.
  if (!rows.length && !(weekdaysOnly && today.slice(0, 7) === date.slice(0, 7))) return;

  const percent = Math.floor(100 * elapsed / minutes);
  const label = { day: "Day", week: fullWeek ? "Full calendar week" : "Week", month: weekdaysOnly ? "Month · Weekdays only" : "Month" }[mode];
  const ordinal = current === null ? `${total} blocks` : `Block ${current}/${total}`;
  const group = root.createDiv({ cls: "tasktime-block-summary", attr: {
    role: "group", "aria-label": `${label} · ${ordinal} · ${duration}-minute blocks`,
  } });
  group.createSpan({ cls: "tasktime-block-ordinal", text: ordinal });
  group.createEl("progress", { cls: "tasktime-block-progress", attr: {
    max: String(minutes), value: String(elapsed), "aria-label": `${label} elapsed`, "aria-valuetext": `${percent}% elapsed`,
  } });
  group.createSpan({ cls: "tasktime-block-percent", text: `${percent}%` });
  group.createSpan({ cls: "tasktime-block-free", text: `${available} free` });
  group.createSpan({ cls: "tasktime-block-left", text: `${remaining} left · ${duration}m` });
  const scope = mode === "week" && !fullWeek ? "Displayed days" : label;
  const details = mode === "month" ? [weekdaysOnly ? "Hover over a weekday for availability." : "Hover over a date for daily availability."] : rows.map(row => `${row.day} · ${row.available} free of ${row.remaining} left`);
  if (hours?.hideOutsideHours) details.unshift(`Day hours · ${formatClock(hours.startHour * 60, data.clockFormat)}–${formatClock(hours.endHour * 60, data.clockFormat)}`);
  setTooltip(group, [`${scope} · ${ordinal} · ${percent}% elapsed · ${duration}-minute blocks`, ...details].join("\n"));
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
  panel.createEl("summary", { text: active ? `${active.name} · ${active.available} free of ${active.remaining} left` : "Day slices" });
  const list = panel.createDiv({ cls: "tasktime-slice-list" });
  for (const slice of slices) {
    const row = list.createDiv({ cls: "tasktime-slice" });
    if (slice === active) row.setAttribute("aria-current", "time");
    row.createSpan({ text: slice.name });
    const past = minute !== null && slice.end <= minute;
    row.createSpan({ text: past ? "Elapsed" : `${slice.available} free of ${slice.remaining} left` });
    const range = slice.total ? `Blocks ${slice.first}–${slice.last}` : "No block starts here";
    row.createEl("small", { text: `${formatClock(slice.start, data.clockFormat)}–${formatClock(slice.end, data.clockFormat)} · ${range}` });
  }
}
