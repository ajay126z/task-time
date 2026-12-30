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
  const busy = bookedSlots(plan, duration, next, stop);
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
  // A shortened final slot still has its own number. Count it once the day ends.
  const completedSlots = Math.floor(elapsed / dayMinutes) * slotsPerDay + Math.floor((elapsed % dayMinutes) / duration);
  return {
    completedSlots, rows, remaining: remainingMinutes / duration, available: availableMinutes / duration, elapsed, minutes,
    current, slots: days.length * slotsPerDay, total: minutes / duration,
  };
}

/** Merge clipped intervals so overlapping bookings consume each minute only once. */
function bookedMinutes(entries: readonly Activity[], from: number, to: number) {
  let until = from, minutes = 0;
  for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
    if (entry.allDay || entry.duration <= 0) continue;
    const end = Math.min(to, entry.start + entry.duration);
    minutes += Math.max(0, end - Math.max(until, entry.start));
    until = Math.max(until, end);
  }
  return minutes;
}

/** Include the usable part of the current slot, even if the slot is partly booked. */
export function availableMinutes(plans: ReadonlyMap<string, readonly Activity[]>, today: string, now: number, hours?: DayHours) {
  const { from, to } = visibleHours(hours);
  let free = 0;
  for (const [day, plan] of plans) {
    if (day < today) continue;
    const start = day === today ? Math.max(from, now) : from;
    if (start < to) free += to - start - bookedMinutes(plan, start, to);
  }
  return free;
}

/** Whole-period bookings include elapsed days. Count actual time once even for overlapping entries. */
export function periodSchedule(plans: Iterable<readonly Activity[]>, duration: BlockDuration, hours?: DayHours) {
  const { from, to } = visibleHours(hours);
  let scheduledMinutes = 0, reservedMinutes = 0, tasks = 0, completed = 0;
  for (const plan of plans) {
    const entries = plan.filter(a => !a.allDay && a.duration > 0 && a.start < to && a.start + a.duration > from);
    if (!entries.length) continue;
    scheduledMinutes += bookedMinutes(entries, from, to);
    for (const entry of entries) {
      if (!entry.plainBullet) {
        tasks++;
        if (entry.done) completed++;
      }
    }
    const blocks = timeBlocks(entries, duration, null, hours);
    reservedMinutes += Math.round((blocks.total - blocks.available) * duration);
  }
  return { scheduledMinutes, scheduledBlocks: reservedMinutes / duration, tasks, completed };
}

/** Shared by capacity calculations and the strip. Partial bookings reserve the touched slot. */
export function bookedSlots(plan: readonly Activity[], duration: BlockDuration, next: number, stop: number) {
  const busy = new Uint8Array(Math.ceil(Math.max(0, stop - next) / duration));
  for (const task of plan) {
    if (task.allDay || task.duration <= 0 || task.start >= stop || task.start + task.duration <= next) continue;
    const left = Math.max(0, Math.floor((task.start - next) / duration));
    const right = Math.ceil((task.start + task.duration - next) / duration);
    busy.fill(1, left, right);
  }
  return busy;
}
