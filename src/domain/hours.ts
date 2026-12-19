import type { Activity, TaskTimeData } from "../core/types";
export interface DayHours { startHour: number; endHour: number; hideOutsideHours?: boolean }
export const DEFAULT_HOURS: DayHours = { startHour: 9, endHour: 17 };
/** Keep the saved range intact while disabling shading, clipping and drag bounds. */
export function activeDayHours(data: TaskTimeData): DayHours | undefined {
  if (!data.dayHoursEnabled) return undefined;
  const { startHour, endHour, hideOutsideHours } = data;
  return { startHour, endHour, hideOutsideHours };
}
/** Resolve the range for block calculations without changing the calendar's display preference. */
export function timeBlockHours(data: TaskTimeData, mode: keyof TaskTimeData["timeBlockCalculationRanges"]): DayHours | undefined {
  const hours = activeDayHours(data);
  const range = data.timeBlockCalculationRanges[mode];
  if (!hours || range === "full-day") return undefined;
  return range === "day-hours" ? { ...hours, hideOutsideHours: true } : hours;
}
export function validHours(hours: DayHours): boolean {
  return Number.isInteger(hours.startHour) && Number.isInteger(hours.endHour)
    && hours.startHour >= 0 && hours.endHour <= 24 && hours.startHour < hours.endHour;
}
/** Grey regions are visual only; clipping supports both halves of the circle. */
export function outsideHours(hours?: DayHours, from = 0, to = 1440): { start: number; duration: number }[] {
  if (!hours || !validHours(hours)) return [];
  return [[0, hours.startHour * 60], [hours.endHour * 60, 1440]]
    .map(([start, end]) => ({ start: Math.max(from, start), end: Math.min(to, end) }))
    .filter(({ start, end }) => end > start)
    .map(({ start, end }) => ({ start, duration: end - start }));
}

export function visibleHours(hours?: DayHours): { from: number; to: number } {
  return hours?.hideOutsideHours && validHours(hours)
    ? { from: hours.startHour * 60, to: hours.endHour * 60 } : { from: 0, to: 1440 };
}
/** Transient blockers keep pointer edits inside the visible range without changing notes. */
export function hourBoundedPlan(plan: Activity[], hours?: DayHours): Activity[] {
  const { from, to } = visibleHours(hours);
  return [...plan, ...(from ? [{ id: "__hours-before", name: "Hidden hours", start: 0, duration: from }] : []),
    ...(to < 1440 ? [{ id: "__hours-after", name: "Hidden hours", start: to, duration: 1440 - to }] : [])];
}
