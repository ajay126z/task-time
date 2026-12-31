import { dateKey } from "./plan";
import type { Activity } from "../core/types";

function eligible(task: Activity) {
  return !task.allDay && !task.done && task.duration > 0;
}

export function activeAt(task: Activity, minute: number) {
  return eligible(task) && task.start <= minute && minute < task.start + task.duration;
}

export function currentFocusTask(day: string, task: Activity, now: Date) {
  return day === dateKey(now) && activeAt(task, now.getHours() * 60 + now.getMinutes());
}

/** Prefer a selected overlap, otherwise show the most recently started activity. */
export function focusSchedule(today: readonly Activity[], tomorrow: readonly Activity[], minute: number, preferred?: string) {
  let current: Activity | undefined, next: Activity | undefined;
  for (const task of today) {
    if (!eligible(task)) continue;
    if (activeAt(task, minute)) {
      if (!current || task.id === preferred || (current.id !== preferred && task.start > current.start)) current = task;
    } else if (task.start > minute && (!next || task.start < next.start)) next = task;
  }
  if (next) return { current, next, tomorrow: false };
  for (const task of tomorrow) {
    if (eligible(task) && (!next || task.start < next.start)) next = task;
  }
  return { current, next, tomorrow: !!next };
}

export function countdown(seconds: number) {
  const value = Math.max(0, Math.ceil(seconds));
  const parts = [Math.floor(value / 60) % 60, value % 60];
  if (value >= 3600) parts.unshift(Math.floor(value / 3600));
  return parts.map(n => String(n).padStart(2, "0")).join(":");
}

/** Local schedule time, including the next day when the planner has crossed midnight. */
export function focusProgress(current: Activity, seconds: number) {
  const total = current.duration * 60;
  const elapsed = Math.min(total, Math.max(0, seconds - current.start * 60));
  return { remaining: total - elapsed, percent: total ? 100 * elapsed / total : 0 };
}

export function focusTransition(current: Activity, next: Activity, tomorrow: boolean) {
  return next.start + (tomorrow ? 1440 : 0) - current.start - current.duration;
}
