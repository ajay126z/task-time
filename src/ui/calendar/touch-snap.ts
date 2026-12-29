import { findOverlap, MIN_ACTIVITY, type DragMode, type Span } from "../../domain/plan";
import type { Activity } from "../../core/types";

/** Only the stationary edge of an existing clipped entry may remain outside the grid. */
export function withinTouchHours(mode: DragMode, original: Span, span: Span, from: number, to: number) {
  const end = span.start + span.duration;
  return span.start < to && end > from &&
    (span.start >= from || (mode === "right" && span.start === original.start)) &&
    (end <= to || (mode === "left" && end === original.start + original.duration));
}

/** Keep a finger near a notch from flipping between two slots. Adjacent
 * activities and the original endpoint can also fall between grid lines. */
export function touchSnap(mode: DragMode, orig: Span, from: number, to: number, step: number) {
  const end = orig.start + orig.duration;
  const anchor = mode === "right" ? end : orig.start;
  let last = anchor;
  let page: string | undefined;
  return (minute: number, plan: Activity[], ignore?: string, date?: string) => {
    const offset = mode === "move" ? orig.duration : 0;
    let next = Math.round(minute / step) * step;
    let distance = step * 0.45;
    function near(value: number) {
      const d = Math.abs(value - minute);
      if (d <= distance) { next = value; distance = d; }
    }
    near(from); near(to - offset);
    for (const item of plan) {
      if (item.id === ignore) continue;
      if (mode !== "left") near(item.start - offset);
      if (mode !== "right") near(item.start + item.duration);
    }
    near(anchor);
    if (date === page && Math.abs(minute - last) < step * 0.6 && distance === step * 0.45) next = last;
    last = next;
    page = date;
    const start = mode === "right" ? orig.start : next;
    const duration = mode === "move" ? orig.duration : (mode === "left" ? end : next) - start;
    const error = duration < Math.min(orig.duration, MIN_ACTIVITY) ? "Minimum duration is 10 minutes"
      : !withinTouchHours(mode, orig, { start, duration }, from, to) ? "Outside visible hours"
      : findOverlap(plan, start, duration, ignore) ? "Time occupied" : undefined;
    return { span: { start, duration }, error };
  };
}
