import { COLORS } from "./colors";
import type { Activity, Slot } from "../core/types";

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;


const pad = (n: number) => String(n).padStart(2, "0");

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseKey(k: string): Date {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(k: string, n: number): string {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

export function weekdayName(k: string): string {
  return WEEKDAYS[(parseKey(k).getDay() + 6) % 7];
}




export function toTime(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

export function toMinutes(t: string): number {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
}

export function formatClock(min: number, fmt: "24h" | "12h"): string {
  const m = ((min % 1440) + 1440) % 1440;
  if (fmt === "24h") return toTime(m);
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${pad(m % 60)} ${h >= 12 ? "PM" : "AM"}`;
}

export function formatDuration(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h ? h + "hr" : ""}${h && m ? " " : ""}${m ? m + "m" : ""}` || "0m";
}

function emptySlot(start: number, duration: number): Slot {
  return { id: `empty-${start}`, name: "Free time",  start, duration, empty: true };
}

// Fill gaps between activities so the ring is always a full circle (adapted from Cloock; see THIRD_PARTY_LICENSES.md).
export function fillEmptyTime(plan: Activity[]): Slot[] {
  const sorted = [...plan].sort((a, b) => a.start - b.start);
  const out: Slot[] = [];
  let cursor = 0;
  for (const a of sorted) {
    if (a.start > cursor) out.push(emptySlot(cursor, a.start - cursor));
    out.push(a);
    cursor = Math.max(cursor, a.start + a.duration);
  }
  if (cursor < 1440) out.push(emptySlot(cursor, 1440 - cursor));
  return out;
}

// Split a 24h day into AM and PM dials (adapted from Cloock; see THIRD_PARTY_LICENSES.md). PM starts are rebased to 0.
export function splitHalves(slots: Slot[]): [Slot[], Slot[]] {
  const am: Slot[] = [];
  const pm: Slot[] = [];
  for (const s of slots) {
    const end = s.start + s.duration;
    if (end <= 720) am.push(s);
    else if (s.start >= 720) pm.push({ ...s, start: s.start - 720 });
    else {
      am.push({ ...s, duration: 720 - s.start });
      pm.push({ ...s, start: 0, duration: end - 720 });
    }
  }
  return [am, pm];
}

export function findOverlap(plan: Activity[], start: number, duration: number, ignoreId?: string): Activity | undefined {
  return plan.find((a) => a.id !== ignoreId && start < a.start + a.duration && a.start < start + duration);
}

export function slotColor(a: Slot): string | null {
  return a.empty ? null : COLORS.slate;
}

export function currentSlot(plan: Activity[], nowMin: number): { current: Slot | null; next: Slot | null } {
  const slots = fillEmptyTime(plan);
  const i = slots.findIndex((s) => nowMin >= s.start && nowMin < s.start + s.duration);
  return { current: i === -1 ? null : slots[i], next: slots[i + 1] ?? null };
}

// ---- timeline helpers (TaskTime's Timeline: 10-minute snapping, no overlaps) ----

export const STEP = 10;
export const MIN_ACTIVITY = 10;

/** First schedulable gap from this minute through midnight, including an ongoing gap. */
export function nextFreeSpan(schedule: Activity[], from: number): Span | undefined {
  for (const slot of fillEmptyTime(schedule.filter(item => !item.allDay))) {
    if (!slot.empty) continue;
    const start = Math.max(from, slot.start);
    const duration = slot.start + slot.duration - start;
    if (duration >= MIN_ACTIVITY) return { start, duration };
  }
}

export const snap = (m: number) => Math.round(m / STEP) * STEP;

export type DragMode = "move" | "left" | "right";
export interface Span { start: number; duration: number }

// Free room on either side of an activity.
export function neighbours(plan: Activity[], id: string): { prevEnd: number; nextStart: number } {
  const sorted = [...plan].sort((a, b) => a.start - b.start);
  const i = sorted.findIndex((a) => a.id === id);
  if (i === -1) return { prevEnd: 0, nextStart: 1440 };
  const prev = sorted[i - 1];
  const next = sorted[i + 1];
  return { prevEnd: prev ? prev.start + prev.duration : 0, nextStart: next ? next.start : 1440 };
}

/** Valid start positions for a `duration`-long block that ignores `id`. */
function freeStarts(plan: Activity[], id: string, duration: number): Array<[number, number]> {
  const maxStart = 1440 - duration;
  if (maxStart < 0) return [];
  const others = plan
    .filter((a) => a.id !== id)
    .sort((a, b) => a.start - b.start);
  const ranges: Array<[number, number]> = [];
  let cursor = 0;
  for (const a of others) {
    const hi = Math.min(a.start - duration, maxStart);
    if (hi >= cursor) ranges.push([cursor, hi]);
    cursor = Math.max(cursor, a.start + a.duration);
  }
  if (cursor <= maxStart) ranges.push([cursor, maxStart]);
  return ranges;
}

/**
 * Start position for a move drag. Unlike `applyDrag` it is not pinned to the
 * immediate neighbours: the block waits at the near edge of whatever it hits
 * and jumps to the other side once the pointer has cleared it, so an activity
 * can be dragged past another one into a free slot.
 */
export function moveTarget(plan: Activity[], id: string, o: Span, dMin: number): number {
  const maxStart = 1440 - o.duration;
  if (maxStart < 0) return o.start;
  const desired = Math.max(0, Math.min(snap(o.start + dMin), maxStart));
  const ranges = freeStarts(plan, id, o.duration);
  if (!ranges.length) return o.start;
  if (ranges.some(([lo, hi]) => desired >= lo && desired <= hi)) return desired;

  let best = o.start;
  if (dMin < 0) {
    // Moving left: sit on the right edge of the obstacle until we clear it.
    for (const [lo] of ranges) {
      if (lo >= desired && lo <= o.start) best = Math.min(best, lo);
    }
  } else {
    for (const [, hi] of ranges) {
      if (hi <= desired && hi >= o.start) best = Math.max(best, hi);
    }
  }
  return best;
}

// New span for a resize drag of dMin minutes, clamped to the neighbours and snapped to 10 minutes.
export function applyDrag(mode: DragMode, o: Span, dMin: number, b: { prevEnd: number; nextStart: number }): Span {
  const lo = Math.min(MIN_ACTIVITY, o.duration);
  if (mode === "move") {
    const s = Math.max(b.prevEnd, Math.min(snap(o.start + dMin), b.nextStart - o.duration));
    return { start: s, duration: o.duration };
  }
  if (mode === "right") {
    const d = Math.max(lo, Math.min(snap(o.duration + dMin), b.nextStart - o.start));
    return { start: o.start, duration: d };
  }
  const end = o.start + o.duration;
  const s = Math.max(b.prevEnd, Math.min(snap(o.start + dMin), end - lo));
  return { start: s, duration: end - s };
}

/** The single usable gap containing the pointer, including any display bounds. */
export function freeGapAt(plan: Activity[], minute: number) {
  if (!Number.isFinite(minute) || minute < 0 || minute >= 1440) return null;
  if (plan.some((a) => minute >= a.start && minute < a.start + a.duration)) return null;
  let freeStart = 0;
  let freeEnd = 1440;
  for (const a of plan) {
    const end = a.start + a.duration;
    if (end <= minute) freeStart = Math.max(freeStart, end);
    else if (a.start > minute) freeEnd = Math.min(freeEnd, a.start);
  }
  return freeEnd - freeStart < MIN_ACTIVITY ? null : { freeStart, freeEnd };
}

/** Snap both ends independently, keeping the original gap even across occupied time. */
export function selectedSpan(gap: { freeStart: number; freeEnd: number }, down: number, at: number): Span {
  const { freeStart, freeEnd } = gap;
  const start = Math.max(freeStart, Math.min(snap(Math.min(down, at)), freeEnd - MIN_ACTIVITY));
  const end = Math.min(freeEnd, Math.max(snap(Math.max(down, at)), start + MIN_ACTIVITY));
  return { start, duration: end - start };
}

// A click uses up to 30 minutes, without shifting the anchor of a drag.
export function freeSlotAt(plan: Activity[], minute: number): Span | null {
  const gap = freeGapAt(plan, minute);
  if (!gap) return null;
  const { freeStart, freeEnd } = gap;
  const start = Math.max(freeStart, Math.min(snap(minute), freeEnd - MIN_ACTIVITY));
  return { start, duration: Math.min(30, freeEnd - start) };
}

/**
 * Closest valid start to `desired` for a `duration`-long block, snapped to
 * `STEP` and ignoring `ignoreId`. Used when dragging a block onto another day,
 * where a relative delta has no meaning. Returns null when the day is full.
 */
export function nearestFreeStart(
  plan: Activity[],
  desired: number,
  duration: number,
  ignoreId?: string,
): number | null {
  const maxStart = 1440 - duration;
  if (duration < MIN_ACTIVITY || maxStart < 0) return null;
  const wanted = Math.max(0, Math.min(snap(desired), maxStart));
  const ranges = freeStarts(plan, ignoreId ?? "", duration);
  if (!ranges.length) return null;
  let best: number | null = null;
  for (const [lo, hi] of ranges) {
    const candidate = Math.max(lo, Math.min(wanted, hi));
    if (best === null || Math.abs(candidate - wanted) < Math.abs(best - wanted)) best = candidate;
  }
  return best;
}
