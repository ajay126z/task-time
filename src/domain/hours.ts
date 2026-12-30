import type { Activity, TaskTimeData } from "../core/types";
export interface DayHours {
  startHour: number;
  startMinute?: number;
  endHour: number;
  endMinute?: number;
  hideOutsideHours?: boolean;
}
export const DEFAULT_HOURS = { startHour: 9, startMinute: 0, endHour: 17, endMinute: 0 };

export function configuredHours({ startHour, startMinute = 0, endHour, endMinute = 0 }: DayHours) {
  return { from: startHour * 60 + startMinute, to: endHour * 60 + endMinute };
}

/** Keep the saved range intact while disabling shading, clipping and drag bounds. */
export function activeDayHours(data: TaskTimeData): DayHours | undefined {
  if (!data.dayHoursEnabled) return undefined;
  const { startHour, startMinute, endHour, endMinute, hideOutsideHours } = data;
  return { startHour, startMinute, endHour, endMinute, hideOutsideHours };
}
/** Resolve the range for block calculations without changing the calendar's display preference. */
export function timeBlockHours(data: TaskTimeData, mode: keyof TaskTimeData["timeBlockCalculationRanges"] | "cycle"): DayHours | undefined {
  const hours = activeDayHours(data);
  const range = mode === "cycle" ? data.cycleRange : data.timeBlockCalculationRanges[mode];
  if (!hours || range === "full-day") return undefined;
  return range === "day-hours" ? { ...hours, hideOutsideHours: true } : hours;
}
export function validHours(hours: DayHours): boolean {
  const { startHour, endHour, startMinute = 0, endMinute = 0 } = hours;
  const { from, to } = configuredHours(hours);
  return Number.isInteger(startHour) && Number.isInteger(endHour)
    && [startMinute, endMinute].every(m => Number.isInteger(m) && m >= 0 && m < 60)
    && from >= 0 && from < to && to <= 1440;
}
/** Grey regions are visual only; clipping supports both halves of the circle. */
export function outsideHours(hours?: DayHours, from = 0, to = 1440): { start: number; duration: number }[] {
  if (!hours || !validHours(hours)) return [];
  const bounds = configuredHours(hours);
  return [[0, bounds.from], [bounds.to, 1440]]
    .map(([start, end]) => ({ start: Math.max(from, start), end: Math.min(to, end) }))
    .filter(({ start, end }) => end > start)
    .map(({ start, end }) => ({ start, duration: end - start }));
}

export function visibleHours(hours?: DayHours): { from: number; to: number } {
  return hours?.hideOutsideHours && validHours(hours)
    ? configuredHours(hours) : { from: 0, to: 1440 };
}
/** Transient blockers keep pointer edits inside the visible range without changing notes. */
export function hourBoundedPlan(plan: Activity[], hours?: DayHours): Activity[] {
  const { from, to } = visibleHours(hours);
  return [...plan, ...(from ? [{ id: "__hours-before", name: "Hidden hours", start: 0, duration: from }] : []),
    ...(to < 1440 ? [{ id: "__hours-after", name: "Hidden hours", start: to, duration: 1440 - to }] : [])];
}
