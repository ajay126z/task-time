import type { Activity, TaskTimeData } from "../core/types";
import { dateKey, findOverlap, MIN_ACTIVITY, toTime } from "./plan";
import { validActivityInput } from "./activity-input";

export interface Recording {
  name: string;
  event: boolean;
  source: string;
  day: string;
  start: number;
  started: number;
  deadline: number;
  limit?: number;
  stopNext?: boolean;
  stopped?: number;
  scheduled?: { start: number; duration: number };
}

export function timerSource(data: TaskTimeData) {
  return JSON.stringify([data.noteSource, data.journalName, data.noteHeading, data.timedTaskFormat]);
}

export function startRecording(data: TaskTimeData, now: Date, name: string, event: boolean, limit: number, task?: Activity): Recording {
  return {
    name, event, day: dateKey(now), start: now.getHours() * 60 + now.getMinutes(),
    started: now.getTime(), deadline: timerDeadline(now.getTime(), limit), limit, stopNext: data.activityTimerStopNext,
    source: timerSource(data),
    scheduled: task && { start: task.start, duration: task.duration },
  };
}

export function timerDeadline(started: number, limit: number) {
  const midnight = new Date(started);
  midnight.setHours(24, 0, 0, 0);
  return Math.min(midnight.getTime(), started + limit * 60000);
}

function original(r: Recording, a: Activity) {
  return r.scheduled && !a.repeat && a.name === r.name && !!a.plainBullet === r.event &&
    a.start === r.scheduled.start && a.duration === r.scheduled.duration;
}

export function nextActivity(r: Recording, plan: readonly Activity[]) {
  let next: Activity | undefined;
  for (const a of plan) {
    if (a.allDay || a.start <= r.start || original(r, a)) continue;
    if (!next || a.start < next.start) next = a;
  }
  if (!next) return;
  const date = new Date(r.started);
  date.setHours(0, next.start, 0, 0);
  const at = date.getTime();
  if (at > r.started) return { task: next, at };
}

// Equal cutoffs belong to the safety limit and require explicit review.
export function scheduledStop(r: Recording, plan: readonly Activity[]) {
  if (!r.stopNext) return;
  const next = nextActivity(r, plan);
  return next && next.at < r.deadline ? next.at : undefined;
}

export function restoreRecording(value: unknown): Recording | undefined {
  if (!value || typeof value !== "object") return;
  const r = value as Recording;
  if (typeof r.name !== "string" || !r.name.trim() || /[\r\n]/.test(r.name) || typeof r.event !== "boolean" ||
    (r.limit !== undefined && (!Number.isInteger(r.limit) || r.limit < MIN_ACTIVITY || r.limit > 1440)) ||
    (r.stopNext !== undefined && typeof r.stopNext !== "boolean") ||
    typeof r.source !== "string" || typeof r.day !== "string" || !validActivityInput(r.day, r.start, MIN_ACTIVITY) ||
    !Number.isSafeInteger(r.started) || !Number.isSafeInteger(r.deadline) || r.deadline <= r.started ||
    r.deadline - r.started > 86400000 || (r.stopped !== undefined &&
      (!Number.isSafeInteger(r.stopped) || r.stopped < r.started || r.stopped > r.deadline)) ||
    (r.scheduled !== undefined && (!r.scheduled || !validActivityInput(r.day, r.scheduled.start, r.scheduled.duration)))) return;
  return r;
}

export function elapsed(r: Recording, now: number) {
  return Math.max(0, Math.min(r.stopped ?? now, r.deadline) - r.started);
}

export function stopwatch(r: Recording, now: number) {
  const seconds = Math.floor(elapsed(r, now) / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(n => String(n).padStart(2, "0")).join(":");
}

export function recordedMinutes(r: Recording) {
  const end = new Date(r.stopped ?? r.deadline);
  return dateKey(end) === r.day ? end.getHours() * 60 + end.getMinutes() - r.start : 1440 - r.start;
}

// Resolve today's entry again after a reload. Never rely on a cached line number.
export function timerTarget(r: Recording, data: TaskTimeData, plan: Activity[], start: number, duration: number) {
  if (timerSource(data) !== r.source) throw new Error("Restore the original Daily Note and entry format settings before saving.");
  if (!validActivityInput(r.day, start, duration)) throw new Error("Adjust the range to at least 10 minutes ending by midnight.");
  const matches = plan.filter(a => original(r, a));
  if (r.scheduled && matches.length !== 1) throw new Error("The scheduled entry changed or is ambiguous. Check the Daily Note before retrying.");
  const target = matches[0];
  const clash = findOverlap(plan, start, duration, target?.id);
  if (clash) throw new Error("Overlaps " + clash.name + " (" + toTime(clash.start) + "–" + toTime(clash.start + clash.duration) + "). Adjust the range or reschedule it first.");
  return target;
}
