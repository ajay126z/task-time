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

/** Assign each block to the range containing its start, even for unaligned boundaries. */
export function rangeBlocks(plan: readonly Activity[], duration: BlockDuration, nowMin: number | null, start: number, end: number, origin: number): TimeBlocks {
  const offset = Math.ceil(start / duration);
  const limit = Math.ceil(end / duration);
  const total = limit - offset;
  const now = Math.max(0, Math.min(1440, nowMin ?? 0));
  const firstWhole = Math.max(offset, Math.ceil(now / duration));
  const remaining = Math.max(0, limit - firstWhole);
  // Mark half-open intervals on the midnight-aligned grid. A partially occupied
  // block is unavailable, and overlapping entries only reserve it once.
  const busy = new Uint8Array(remaining);
  for (const task of plan) {
    if (task.allDay || task.duration <= 0) continue;
    const first = Math.max(firstWhole, Math.floor(task.start / duration));
    const stop = Math.min(limit, Math.ceil((task.start + task.duration) / duration));
    if (first < stop) busy.fill(1, first - firstWhole, stop - firstWhole);
  }
  return {
    duration, total, remaining,
    current: nowMin === null || now < start || now >= end ? null : Math.floor((now - origin) / duration) + 1,
    available: remaining - busy.reduce((count, value) => count + value, 0),
  };
}

/** Progress measures planning time across the included days, independent of task completion. */
export function periodBlocks(days: readonly string[], today: string, nowMin: number, duration: BlockDuration,
  getPlan: (day: string) => readonly Activity[], hours?: DayHours) {
  const { from, to } = visibleHours(hours);
  const dayMinutes = to - from;
  let elapsed = 0, remaining = 0, available = 0;
  const rows = [];
  for (const day of days) {
    if (day < today) {
      elapsed += dayMinutes;
      continue;
    }
    const minute = day === today ? nowMin : null;
    if (minute !== null) elapsed += Math.max(0, Math.min(minute, to) - from);
    const blocks = timeBlocks(getPlan(day), duration, minute, hours);
    remaining += blocks.remaining;
    available += blocks.available;
    rows.push({ day, ...blocks });
  }
  const minutes = days.length * dayMinutes;
  // Only an included date inside the planning window has a current block.
  const current = rows[0]?.current != null ? Math.floor(elapsed / duration) + 1 : null;
  return { rows, remaining, available, elapsed, minutes, current, total: minutes / duration };
}
