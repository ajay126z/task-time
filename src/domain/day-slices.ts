import { visibleHours, type DayHours } from "./hours";
import type { Activity, BlockDuration } from "../core/types";
import { rangeBlocks } from "./time-blocks";

export const DEFAULT_SLICES = `00:00 Sleep
07:00 Morning routine
10:00 Morning work
13:00 Lunch and work
16:00 Afternoon work
19:00 Dinner and family
22:00 Wind down`;

export function parseSlices(value: unknown) {
  if (typeof value !== "string") return null;
  const slices: { start: number; name: string }[] = [];
  for (const line of value.trim().split(/\r?\n/)) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)\s+(.+)$/.exec(line.trim());
    if (!match) return null;
    const start = Number(match[1]) * 60 + Number(match[2]);
    if (slices.length ? start <= slices[slices.length - 1].start : start !== 0) return null;
    slices.push({ start, name: match[3] });
  }
  return slices;
}

export function daySlices(value: string, plan: readonly Activity[], duration: BlockDuration, nowMin: number | null, hours?: DayHours) {
  const slices = parseSlices(value) ?? [];
  const { from, to } = visibleHours(hours);
  return slices.flatMap((slice, i) => {
    const start = Math.max(from, slice.start);
    const end = Math.min(to, slices[i + 1]?.start ?? 1440);
    if (end <= start) return [];
    const blocks = rangeBlocks(plan, duration, nowMin, start, end, from, to);
    const first = Math.ceil((start - from) / duration) + 1;
    return [{ name: slice.name, start, end, first, last: first + Math.ceil(blocks.total) - 1, ...blocks }];
  });
}
