import { categoryMatches } from "./category-groups";
import type { Activity, TaskTimeData } from "../core/types";
import { addDays, dateKey, parseKey } from "./plan";
import { isWeekend } from "./weekly";
import { cyclePeriod, cycleStats, shiftCycle } from "./cycle";

export interface Contribution { day: string; activity: Activity; minutes: number }

export type Comparison = "progress" | "full" | "year" | "custom" | "range";

export interface InsightRange { start: string; end: string }

export function rangeError({ start, end }: InsightRange, maxDate: string) {
  if (![start, end].every(day => /^\d{4}-\d{2}-\d{2}$/.test(day) && dateKey(parseKey(day)) === day))
    return "Enter a valid start and end date.";
  if (start > end) return "End date must be on or after the start date.";
  if (end > maxDate) return "Choose dates before the selected cycle.";
  return "";
}

/** Keep availability scoped to the whole cycle even when comparing only elapsed dates. */
export function insightPeriods(date: string, data: TaskTimeData, today?: string, choice?: Comparison, custom?: string, range?: InsightRange) {
  const cycle = cyclePeriod(date, data);
  const active = !!today && cycle.start <= today && today <= cycle.end;
  const mode = choice === "progress" && today && cycle.start > today ? "full" : choice ?? (active ? "progress" : "full");
  const prior = shiftCycle(date, data, -1);
  const maxDate = addDays(cycle.start, -1);
  const customDate = custom && custom <= maxDate ? custom : prior;
  // Week cycles retain their weekday alignment across leap years.
  const yearStart = String(Number(cycle.start.slice(0, 4)) - 1) + cycle.start.slice(4);
  let previous = mode === "year" && data.cyclePeriod === "weeks"
    ? cycle.days.map(day => addDays(day, -364))
    : cyclePeriod(mode === "year" ? yearStart : mode === "custom" ? customDate : prior, data).days;
  if (mode === "range" && range && !rangeError(range, maxDate)) {
    previous = [];
    for (let day = range.start; day <= range.end; day = addDays(day, 1)) previous.push(day);
  }
  let current = cycle.days;
  if (mode === "progress") {
    const counted = (day: string) => !data.excludeCycleWeekends || !isWeekend(day, data.weekendDays);
    const elapsed = current.filter(day => (!today || day <= today) && counted(day));
    const baseline = previous.filter(counted);
    const count = Math.min(elapsed.length, baseline.length);
    current = elapsed.slice(0, count);
    previous = baseline.slice(0, count);
  }
  return { mode, active, current, previous, cycle, maxDate, customDate };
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
  const counted = [...stats.rows.values()].filter(row => row.included).length;
  return { ...stats, days, entries, done, tasks, counted, duration: data.cycleBlockDuration };
}

export type InsightSummary = ReturnType<typeof insightSummary>;
export function compareCategories(current: InsightSummary, previous: InsightSummary) {
  const categories = new Map([...previous.allocation, ...current.allocation].map(item => [item.tag, item]));
  const amounts = (summary: InsightSummary) => new Map(summary.allocation.map(item => [item.tag, item.minutes]));
  const a = amounts(current), b = amounts(previous);
  return [...categories.values()].map(item => ({ ...item, minutes: a.get(item.tag) ?? 0, previous: b.get(item.tag) ?? 0 }))
    .sort((x, y) => y.minutes - x.minutes || y.previous - x.previous);
}

/** Oldest first. A custom baseline does not shift the trend timeline. */
export function trendPeriods(periods: ReturnType<typeof insightPeriods>, data: TaskTimeData) {
  const windows = [periods.current];
  let start = periods.cycle.start;
  for (let i = 1; i < 6; i++) {
    const prior = cyclePeriod(addDays(start, -1), data);
    start = prior.start;
    windows.unshift(periods.mode === "progress"
      ? prior.days.filter(day => !data.excludeCycleWeekends || !isWeekend(day, data.weekendDays)).slice(0, periods.current.length)
      : prior.days);
  }
  return windows;
}

export type TrendTotals = Pick<InsightSummary, "scheduled" | "capacity" | "allocation">;

export function trendMinutes(stats: TrendTotals, tag?: string) {
  if (tag === undefined) return stats.scheduled;
  if (tag === "") return stats.allocation.find(item => item.tag === "")?.minutes ?? 0;
  return stats.allocation.reduce((total, item) =>
    total + (categoryMatches(tag, item.tag) ? item.minutes : 0), 0);
}
