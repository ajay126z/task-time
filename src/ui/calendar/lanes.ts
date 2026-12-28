import type { Span } from "../../domain/plan";

/** Pack existing note overlaps. Touching endpoints share a lane, and each connected
 * group uses only its own peak concurrency. Never reorder the editable plan. */
export function calendarLanes<T extends Span>(plan: readonly T[], from: number, to: number) {
  const lanes = new Map<T, { index: number; count: number }>();
  const ends: number[] = [];
  const group: T[] = [];
  const finish = () => {
    if (ends.length > 1) for (const item of group) lanes.get(item)!.count = ends.length;
    else if (group.length) lanes.delete(group[0]);
    ends.length = 0;
    group.length = 0;
  };
  let until = -Infinity;
  const visible = plan.filter(item => item.start < to && item.start + item.duration > from);
  visible.sort((a, b) => a.start - b.start || b.duration - a.duration);
  for (const item of visible) {
    if (item.start >= until) finish();
    const free = ends.findIndex(end => end <= item.start);
    const index = free < 0 ? ends.length : free;
    ends[index] = item.start + item.duration;
    until = Math.max(until, ends[index]);
    lanes.set(item, { index, count: 1 });
    group.push(item);
  }
  finish();
  return lanes;
}

export function applyLane(element: HTMLElement, lane?: { index: number; count: number }) {
  if (!lane) return;
  element.classList.add("has-lane");
  element.style.setProperty("--tt-lane-start", (100 * lane.index / lane.count) + "%");
  element.style.setProperty("--tt-lane-end", (100 * (lane.count - lane.index - 1) / lane.count) + "%");
}
