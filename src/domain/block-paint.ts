import { activityColor, categoryLabel, visibleCategories } from "./activity-colors";
import type { Activity, ActivityColor, TaskTimeData } from "../core/types";
import type { Span } from "./plan";

export interface Brush {
  open: boolean;
  name: string;
  event: boolean;
  saving?: boolean;
}

/** Return the actual free portions of a tile, merging existing overlaps first. */
export function tileGaps(cell: Span, entries: readonly Span[]): Span[] {
  const gaps: Span[] = [];
  let cursor = cell.start;
  const end = cell.start + cell.duration;
  for (const a of [...entries].sort((a, b) => a.start - b.start)) {
    if (a.start >= end || cursor >= end) break;
    if (a.start > cursor) gaps.push({ start: cursor, duration: a.start - cursor });
    cursor = Math.max(cursor, a.start + a.duration);
  }
  if (cursor < end) gaps.push({ start: cursor, duration: end - cursor });
  return gaps;
}

/** A stroke includes the destination tile but never crosses an occupied minute. */
export function paintRange(gap: { freeStart: number; freeEnd: number }, anchor: number, at: number,
  from: number, to: number, size: number): Span {
  const first = from + Math.floor((anchor - from) / size) * size;
  at = from + Math.floor((at - from) / size) * size;
  const start = Math.max(from, gap.freeStart, Math.min(first, at));
  const end = Math.min(to, gap.freeEnd, Math.max(first, at) + size);
  return { start, duration: end - start };
}

export function categoryTitle(rule: ActivityColor) {
  return categoryLabel(rule) + " " + rule.tag;
}

export type PaintChoice = Pick<Brush, "name" | "event">;
export function paintChoices(data: Pick<TaskTimeData, "timedTaskFormat" | "activityColorsEnabled" | "activityColors"> & Partial<Pick<TaskTimeData, "categoryDepth">>,
  entries: readonly Activity[]): PaintChoice[] {
  const choices: PaintChoice[] = [];
  const rules = data.activityColorsEnabled ? visibleCategories(data) : [];
  function add(name: string, event: boolean) {
    if (data.timedTaskFormat !== "mixed") event = data.timedTaskFormat === "bullet";
    if (name && !choices.some(c => c.name === name && c.event === event)) choices.push({ name, event });
  }
  if (data.activityColorsEnabled && data.activityColors.length) {
    for (const rule of rules) add(categoryTitle(rule), false);
  } else {
    for (const name of ["Work", "Meeting", "Break"]) add(name, false);
  }
  for (const entry of entries) {
    if (entry.allDay) continue;
    const rule = data.activityColorsEnabled && activityColor(entry.name, data.activityColors);
    if (rule && !rules.includes(rule)) continue;
    // Reuse only the visible title and type. Never copy a note's block identifier.
    add(entry.name.replace(/\s+\^[\w-]+\s*$/, "").trim(), !!entry.plainBullet);
    if (choices.length >= 24) break;
  }
  return choices;
}
