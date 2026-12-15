import { validHours, type DayHours } from "./hours";
import type { Activity, BlockDuration } from "../core/types";

export interface TimeBlocks {
  duration: BlockDuration;
  total: number;
  current: number | null;
  remaining: number;
  available: number;
}

/** Minutes are local clock minutes. Pass 0 for the start of today and null for a future day. */
export function timeBlocks(plan: readonly Activity[], duration: BlockDuration, nowMin: number | null, hours?: DayHours): TimeBlocks {
  return rangeBlocks(plan, duration, nowMin, 0, 1440, hours);
}

/** Assign each block to the range containing its start, even for unaligned boundaries. */
export function rangeBlocks(plan: readonly Activity[], duration: BlockDuration, nowMin: number | null, start: number, end: number, hours?: DayHours): TimeBlocks {
  const offset = Math.ceil(start / duration);
  const limit = Math.ceil(end / duration);
  const total = limit - offset;
  const now = Math.max(0, Math.min(1440, nowMin ?? 0));
  // Keep the midnight-based block numbers. Limit only the planning window,
  // independently of whether the calendar shades or hides outside hours.
  const window = hours && validHours(hours) ? hours : undefined;
  const from = window ? window.startHour * 60 : 0;
  const until = window ? window.endHour * 60 : 1440;
  const firstWhole = Math.max(offset, Math.ceil(Math.max(now, from) / duration));
  const stopAt = Math.min(limit, Math.floor(until / duration));
  const remaining = Math.max(0, stopAt - firstWhole);
  // Mark half-open intervals on the midnight-aligned grid. A partially occupied
  // block is unavailable, and overlapping entries only reserve it once.
  const busy = new Uint8Array(remaining);
  for (const task of plan) {
    if (task.allDay || task.duration <= 0) continue;
    const first = Math.max(firstWhole, Math.floor(task.start / duration));
    const stop = Math.min(stopAt, Math.ceil((task.start + task.duration) / duration));
    if (first < stop) busy.fill(1, first - firstWhole, stop - firstWhole);
  }
  return {
    duration, total, remaining,
    current: nowMin === null || now < start || now >= end ? null : Math.floor(now / duration) + 1,
    available: remaining - busy.reduce((count, value) => count + value, 0),
  };
}

/** Progress measures wall time across the displayed days, independent of task completion. */
export function periodBlocks(days: readonly string[], today: string, nowMin: number, duration: BlockDuration,
  getPlan: (day: string) => readonly Activity[], hours?: DayHours) {
  let elapsed = 0, remaining = 0, available = 0;
  const rows = [];
  for (const day of days) {
    if (day < today) {
      elapsed += 1440;
      continue;
    }
    const minute = day === today ? nowMin : null;
    elapsed += minute ?? 0;
    const blocks = timeBlocks(getPlan(day), duration, minute, hours);
    remaining += blocks.remaining;
    available += blocks.available;
    rows.push({ day, ...blocks });
  }
  const minutes = days.length * 1440;
  return { rows, remaining, available, elapsed, minutes };
}
