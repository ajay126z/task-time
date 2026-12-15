import type { Activity, BlockDuration } from "../core/types";

export interface TimeBlocks {
  duration: BlockDuration;
  total: number;
  current: number | null;
  remaining: number;
  available: number;
}

/** Minutes are local clock minutes. Pass 0 for the start of today and null for a future day. */
export function timeBlocks(plan: readonly Activity[], duration: BlockDuration, nowMin: number | null): TimeBlocks {
  const total = 1440 / duration;
  const now = Math.max(0, Math.min(1440, nowMin ?? 0));
  const firstWhole = Math.ceil(now / duration);
  const remaining = total - firstWhole;
  // Mark half-open intervals on the midnight-aligned grid. A partially occupied
  // block is unavailable, and overlapping entries only reserve it once.
  const busy = new Uint8Array(total);
  for (const task of plan) {
    if (task.allDay || task.duration <= 0) continue;
    const first = Math.max(firstWhole, Math.floor(task.start / duration));
    const end = Math.min(total, Math.ceil((task.start + task.duration) / duration));
    if (first < end) busy.fill(1, first, end);
  }
  return {
    duration, total, remaining,
    current: nowMin === null || now >= 1440 ? null : Math.floor(now / duration) + 1,
    available: remaining - busy.reduce((count, value) => count + value, 0),
  };
}
