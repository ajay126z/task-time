import { visibleHours, type DayHours } from "./hours";
import type { Activity, BlockDuration } from "../core/types";

export interface TimeBlocks {
  duration: BlockDuration;
  total: number;
  current: number | null;
  remaining: number;
  available: number;
}

/** Minutes are local clock minutes. Pass null for a future date. */
export function timeBlocks(plan: readonly Activity[], duration: BlockDuration, nowMin: number | null, hours?: DayHours): TimeBlocks {
  const { from, to } = visibleHours(hours);
  return rangeBlocks(plan, duration, nowMin, from, to, from);
}

/** Keep fractional capacity separate from the number of numbered slots. */
export function formatBlocks(value: number): string {
  return String(Math.round(value * 100) / 100);
}

/** A slice owns the slots starting in it. Only the planning day can shorten the final slot. */
export function rangeBlocks(plan: readonly Activity[], duration: BlockDuration, nowMin: number | null,
  start: number, end: number, origin: number, dayEnd = end): TimeBlocks {
  const first = origin + Math.ceil((start - origin) / duration) * duration;
  const stop = Math.min(dayEnd, origin + Math.ceil((end - origin) / duration) * duration);
  const total = Math.max(0, stop - first) / duration;
  const now = nowMin ?? 0;
  const next = Math.max(first, origin + Math.ceil((now - origin) / duration) * duration);
  const remainingMinutes = Math.max(0, stop - next);
  const busy = new Uint8Array(Math.ceil(remainingMinutes / duration));
  for (const task of plan) {
    if (task.allDay || task.duration <= 0 || task.start >= stop || task.start + task.duration <= next) continue;
    const left = Math.max(0, Math.floor((task.start - next) / duration));
    const right = Math.ceil((task.start + task.duration - next) / duration);
    busy.fill(1, left, right);
  }
  let availableMinutes = remainingMinutes;
  for (let i = 0; i < busy.length; i++) {
    if (busy[i]) availableMinutes -= Math.min(duration, remainingMinutes - i * duration);
  }
  return {
    duration, total, remaining: remainingMinutes / duration, available: availableMinutes / duration,
    current: nowMin === null || now < start || now >= end ? null : Math.floor((now - origin) / duration) + 1,
  };
}

/** Progress measures planning time across the included days, independent of task completion. */
export function periodBlocks(days: readonly string[], today: string, nowMin: number, duration: BlockDuration,
  getPlan: (day: string) => readonly Activity[], hours?: DayHours) {
  const { from, to } = visibleHours(hours);
  const dayMinutes = to - from;
  let elapsed = 0, remainingMinutes = 0, availableMinutes = 0;
  const rows = [];
  for (const day of days) {
    if (day < today) {
      elapsed += dayMinutes;
      continue;
    }
    const minute = day === today ? nowMin : null;
    if (minute !== null) elapsed += Math.max(0, Math.min(minute, to) - from);
    const blocks = timeBlocks(getPlan(day), duration, minute, hours);
    remainingMinutes += Math.round(blocks.remaining * duration);
    availableMinutes += Math.round(blocks.available * duration);
    rows.push({ day, ...blocks });
  }
  const minutes = days.length * dayMinutes;
  const slotsPerDay = Math.ceil(dayMinutes / duration);
  const current = rows[0]?.current == null ? null : (days.length - rows.length) * slotsPerDay + rows[0].current;
  return {
    rows, remaining: remainingMinutes / duration, available: availableMinutes / duration, elapsed, minutes,
    current, slots: days.length * slotsPerDay, total: minutes / duration,
  };
}
