import type { Activity } from "../core/types";

function eligible(task: Activity) {
  return !task.allDay && !task.done && task.duration > 0;
}

export function activeAt(task: Activity, minute: number) {
  return eligible(task) && task.start <= minute && minute < task.start + task.duration;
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
