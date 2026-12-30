import type { Activity, TaskTimeData } from "../core/types";
import { cyclePeriod, cycleStats, shiftCycle } from "./cycle";

export interface Contribution { day: string; activity: Activity; minutes: number }

export function insightPeriods(date: string, data: TaskTimeData) {
  return {
    current: cyclePeriod(date, data).days,
    previous: cyclePeriod(shiftCycle(date, data, -1), data).days,
  };
}

export function insightSummary(days: string[], data: TaskTimeData, today: string, now: number,
  read: (date: string) => readonly Activity[], allDay: (date: string) => readonly Activity[]) {
  const entries = new Map<string, Contribution[]>();
  let done = 0, tasks = 0;
  const plans = new Map(days.map(day => [day, read(day)]));
  const stats = cycleStats(days, data, today, now, day => plans.get(day) ?? [], (day, activity, tag, minutes) => {
    const group = entries.get(tag) ?? [];
    group.push({ day, activity, minutes });
    entries.set(tag, group);
  });
  for (const day of days) {
    if (!stats.rows.get(day)?.included) continue;
    for (const task of [...plans.get(day) ?? [], ...allDay(day)]) {
      if (task.plainBullet || (!task.allDay && (task.start >= stats.to || task.start + task.duration <= stats.from))) continue;
      tasks++;
      if (task.done) done++;
    }
  }
  return { ...stats, days, entries, done, tasks, duration: data.cycleBlockDuration };
}

export type InsightSummary = ReturnType<typeof insightSummary>;
export function compareCategories(current: InsightSummary, previous: InsightSummary) {
  const categories = new Map([...previous.allocation, ...current.allocation].map(item => [item.tag, item]));
  const amounts = (summary: InsightSummary) => new Map(summary.allocation.map(item => [item.tag, item.minutes]));
  const a = amounts(current), b = amounts(previous);
  return [...categories.values()].map(item => ({ ...item, minutes: a.get(item.tag) ?? 0, previous: b.get(item.tag) ?? 0 }))
    .sort((x, y) => y.minutes - x.minutes || y.previous - x.previous);
}
