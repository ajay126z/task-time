import type { Activity, TaskTimeData } from "../core/types";
import { cyclePeriod, cycleStats, shiftCycle } from "./cycle";
import { addDays, parseKey } from "./plan";
import { weekDays } from "./weekly";

export type InsightMode = "day" | "week" | "month" | "cycle";
export interface Contribution { day: string; activity: Activity; minutes: number }

function month(date: string) {
  const first = date.slice(0, 7) + "-01";
  const last = parseKey(first);
  last.setMonth(last.getMonth() + 1, 0);
  return Array.from({ length: last.getDate() }, (_, i) => addDays(first, i));
}

/** A short Week page compares with the preceding page. Workweeks shift by seven days. */
export function insightPeriods(mode: InsightMode, date: string, data: TaskTimeData, displayed: string[], step: number) {
  if (mode === "cycle") return {
    current: cyclePeriod(date, data).days, previous: cyclePeriod(shiftCycle(date, data, -1), data).days,
  };
  if (mode === "month") return { current: month(date), previous: month(addDays(date.slice(0, 7) + "-01", -1)) };
  if (mode === "day") return { current: [date], previous: [addDays(date, -1)] };
  const full = data.weekBlockScope !== "displayed";
  const current = full ? weekDays(displayed[0], data.weekStartsOn) : displayed;
  return { current, previous: current.map(day => addDays(day, full ? -7 : -step)) };
}

export function insightSummary(mode: InsightMode, days: string[], data: TaskTimeData, today: string, now: number,
  read: (date: string) => readonly Activity[], allDay: (date: string) => readonly Activity[]) {
  const duration = mode === "cycle" ? data.cycleBlockDuration : data.blockDurations[mode];
  const settings = mode === "cycle" ? data : {
    ...data, cycleRange: data.timeBlockCalculationRanges[mode], cycleBlockDuration: duration || data.cycleBlockDuration,
    excludeCycleWeekends: mode === "week" ? data.weekBlockScope === "workweek" : mode === "month" && data.excludeMonthBlockWeekends,
  };
  const entries = new Map<string, Contribution[]>();
  let done = 0, tasks = 0;
  const plans = new Map(days.map(day => [day, read(day)]));
  const stats = cycleStats(days, settings, today, now, day => plans.get(day) ?? [], (day, activity, tag, minutes) => {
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
  return { ...stats, days, entries, done, tasks, duration };
}

export type InsightSummary = ReturnType<typeof insightSummary>;
export function compareCategories(current: InsightSummary, previous: InsightSummary) {
  const categories = new Map([...previous.allocation, ...current.allocation].map(item => [item.tag, item]));
  const amounts = (summary: InsightSummary) => new Map(summary.allocation.map(item => [item.tag, item.minutes]));
  const a = amounts(current), b = amounts(previous);
  return [...categories.values()].map(item => ({ ...item, minutes: a.get(item.tag) ?? 0, previous: b.get(item.tag) ?? 0 }))
    .sort((x, y) => y.minutes - x.minutes || y.previous - x.previous);
}
