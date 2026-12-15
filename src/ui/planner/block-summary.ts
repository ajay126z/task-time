import { activeDayHours } from "../../domain/hours";
import { monthDays } from "../calendar/month";
import { formatClock } from "../../domain/plan";
import { daySlices } from "../../domain/day-slices";
import { setTooltip } from "obsidian";
import type { Activity, TaskTimeData } from "../../core/types";
import { periodBlocks } from "../../domain/time-blocks";
import { visibleWeekDays } from "../../domain/weekly";

export function drawBlockSummary(root: HTMLElement, mode: "day" | "week" | "month", date: string, today: string,
  nowMin: number, data: TaskTimeData, getPlan: (day: string) => readonly Activity[]) {
  if (!data.timeBlocksEnabled) return;
  const clock = mode === "day" && data.dayLayout === "circle";
  // The clock already presents counts, so it only needs today's progress.
  if (clock && date !== today) return;
  const days = mode === "month"
    ? monthDays(date, data.weekStartsOn).filter(day => day.slice(0, 7) === date.slice(0, 7))
    : mode === "week" ? visibleWeekDays(date, data) : [date];
  const { rows, remaining, available, elapsed, minutes } = periodBlocks(days, today, nowMin, data.blockDuration, getPlan, activeDayHours(data));
  if (!rows.length) return;

  const group = root.createDiv({ cls: "tasktime-block-summary" });
  const percent = Math.floor(100 * elapsed / minutes);
  const label = { day: "Day", week: "Week", month: "Month" }[mode];
  const current = mode === "day" && !clock ? rows[0].current : null;
  group.createSpan({ text: current ? `Block ${current}/${rows[0].total}` : label });
  group.createEl("progress", { cls: "tasktime-block-progress", attr: {
    max: String(minutes), value: String(elapsed), "aria-label": `${label} elapsed`, "aria-valuetext": `${percent}% elapsed`,
  } });
  group.createSpan({ text: `${percent}%` });
  if (!clock) {
    group.createSpan({ cls: "tasktime-block-free", text: `${available} free` });
    group.createSpan({ text: `${remaining} left · ${data.blockDuration}m` });
  }
  const scope = mode === "week" ? "Displayed days" : label;
  const details = mode === "month" ? ["Hover over a date for daily availability."] : rows.map(row => `${row.day} · ${row.available} free of ${row.remaining} left`);
  const hours = activeDayHours(data);
  if (hours) details.unshift(`Availability · ${formatClock(hours.startHour * 60, data.clockFormat)}–${formatClock(hours.endHour * 60, data.clockFormat)}`);
  setTooltip(group, [`${scope} · ${percent}% elapsed · ${data.blockDuration}-minute blocks`, ...details].join("\n"));
}

export function drawDaySlices(root: HTMLElement, data: TaskTimeData, plan: Activity[], minute: number | null,
  expanded: boolean, onToggle: (open: boolean) => void) {
  const slices = daySlices(data.daySliceSchedule, plan, data.blockDuration, minute, activeDayHours(data));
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
