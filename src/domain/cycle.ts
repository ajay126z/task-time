import { categoryGroups } from "./category-groups";
import type { Activity, TaskTimeData } from "../core/types";
import { activityColor, categoryLabel } from "./activity-colors";
import { timeBlockHours, visibleHours } from "./hours";
import { addDays, dateKey, parseKey } from "./plan";
import { periodBlocks, periodSchedule } from "./time-blocks";
import { isWeekend, weekStart } from "./weekly";

type PeriodSettings = Pick<TaskTimeData, "cyclePeriod" | "cycleWeeks" | "cycleAnchor" | "weekStartsOn">;
const monthLabel = new Intl.DateTimeFormat(undefined, { month: "short" });
const ordinal = (day: string) => Date.parse(day + "T00:00:00Z") / 86400000;

/** Dates use local calendar days. UTC ordinals keep DST changes out of week arithmetic. */
export function cyclePeriod(date: string, data: PeriodSettings) {
  const first = data.weekStartsOn;
  let start: string, length: number, label: string;
  if (data.cyclePeriod === "year") {
    label = date.slice(0, 4);
    start = label + "-01-01";
    length = ordinal(label + "-12-31") - ordinal(start) + 1;
  } else if (data.cyclePeriod === "month" || data.cyclePeriod === "quarter") {
    const value = parseKey(date);
    const span = data.cyclePeriod === "month" ? 1 : 3;
    const index = Math.floor(value.getMonth() / span);
    start = dateKey(new Date(value.getFullYear(), index * span, 1));
    length = ordinal(dateKey(new Date(value.getFullYear(), (index + 1) * span, 1))) - ordinal(start);
    label = span === 1 ? monthLabel.format(value) : "Q" + (index + 1);
  } else {
    const anchor = weekStart(data.cycleAnchor || "1970-01-05", first);
    length = data.cycleWeeks * 7;
    const index = Math.floor((ordinal(date) - ordinal(anchor)) / length);
    start = addDays(anchor, index * length);
    label = data.cycleWeeks + "w";
  }
  const days = Array.from({ length }, (_, i) => addDays(start, i));
  const offset = ordinal(start) - ordinal(weekStart(start, first));
  return { days, start, end: days[length - 1], label, offset, weeks: Math.ceil((length + offset) / 7) };
}

export function shiftCycle(date: string, data: PeriodSettings, step: number) {
  const period = cyclePeriod(date, data);
  return step < 0 ? cyclePeriod(addDays(period.start, -1), data).start : addDays(period.end, 1);
}

export function cycleStats(days: string[], data: TaskTimeData, today: string, now: number,
  getPlan: (date: string) => readonly Activity[],
  onBooked?: (day: string, task: Activity, tag: string, minutes: number) => void) {
  const hours = timeBlockHours(data, "cycle");
  const { from, to } = visibleHours(hours);
  const duration = data.cycleBlockDuration;
  const included: string[] = [];
  const allocation = new Map<string, { tag: string; name: string; color?: string; minutes: number }>();
  const plans = new Map<string, readonly Activity[]>();
  const rows = new Map<string, { booked: number; free: number; included: boolean; count: number; categories: ReadonlyMap<string, number>; color?: string; category?: string; categoryMinutes?: number }>();
  let scheduled = 0, futureFree = 0, reserved = 0;
  for (const day of days) {
    const plan = getPlan(day);
    const countDay = !data.excludeCycleWeekends || !isWeekend(day, data.weekendDays);
    const { scheduledMinutes: booked, scheduledBlocks } = periodSchedule([plan], duration, hours);
    const remainingStart = day < today ? to : day === today ? Math.max(from, Math.min(now, to)) : from;
    let free = to - remainingStart;
    let until = from;
    const totals = new Map<string, number>();
    // Assign overlapping minutes once, to the earliest-starting entry.
    for (const task of [...plan].sort((a, b) => a.start - b.start)) {
      if (task.allDay) continue;
      const start = Math.max(until, task.start), end = Math.min(to, task.start + task.duration);
      if (start >= end) continue;
      until = end;
      free -= Math.max(0, end - Math.max(start, remainingStart));
      const rule = data.activityColorsEnabled ? activityColor(task.name, data.activityColors) : undefined;
      const key = rule?.tag ?? "";
      totals.set(key, (totals.get(key) ?? 0) + end - start);
      if (countDay) {
        onBooked?.(day, task, key, end - start);
        const bucket = allocation.get(key) ?? { tag: key, name: rule ? categoryLabel(rule) : "Uncategorized", color: rule?.color, minutes: 0 };
        bucket.minutes += end - start;
        allocation.set(key, bucket);
      }
    }
    const dominant = [...totals].sort((a, b) => b[1] - a[1])[0]?.[0];
    const category = dominant && data.activityColors.find(rule => rule.tag === dominant);
    rows.set(day, { booked, free, included: countDay, count: plan.length, categories: totals,
      color: category ? category.color : undefined, category: category ? categoryLabel(category) : dominant === "" ? "Uncategorized" : undefined,
      categoryMinutes: dominant === undefined ? undefined : totals.get(dominant) });
    if (!countDay) continue;
    included.push(day);
    plans.set(day, plan);
    scheduled += booked;
    reserved += scheduledBlocks;
    futureFree += free;
  }
  const blocks = periodBlocks(included, today, now, duration, day => plans.get(day) ?? [], hours);
  const rules = data.activityColorsEnabled ? data.activityColors : [];
  const sorted = [...allocation.values()].sort((a, b) => b.minutes - a.minutes);
  const groups = categoryGroups(sorted, rules);
  return { rules, groups, filters: groups.flatMap(group => [group, ...group.children]), rows, scheduled, futureFree, capacity: blocks.minutes, unplanned: blocks.minutes - scheduled,
    blocks, reserved, from, to, allocation: sorted };
}

/** Preserve cycle-wide color order for comparison across weeks. */
export function weekAllocation(stats: ReturnType<typeof cycleStats>, days: readonly string[]) {
  const minutes = new Map<string, number>();
  for (const day of days) {
    const row = stats.rows.get(day);
    if (!row?.included) continue;
    for (const [tag, value] of row.categories) minutes.set(tag, (minutes.get(tag) ?? 0) + value);
  }
  return stats.allocation.filter(item => minutes.has(item.tag))
    .map(item => ({ ...item, minutes: minutes.get(item.tag)! }));
}

export function scheduledChange(scheduled: number, prior?: number) {
  if (prior === undefined) return undefined;
  if (!prior) return scheduled ? "new" as const : undefined;
  return Math.round((scheduled - prior) * 1000 / prior) / 10;
}

/** Compare only adjacent complete weeks inside the displayed cycle. */
export function weekBreakdown(stats: ReturnType<typeof cycleStats>, days: readonly string[], previous: readonly string[]) {
  function totals(dates: readonly string[]) {
    let scheduled = 0, available = 0;
    for (const date of dates) {
      const row = stats.rows.get(date);
      if (!row?.included) continue;
      scheduled += row.booked;
      available += row.free;
    }
    return { scheduled, available };
  }
  const { scheduled, available } = totals(days);
  const prior = days.length === 7 && previous.length === 7 ? totals(previous).scheduled : undefined;
  const change = scheduledChange(scheduled, prior);
  return { scheduled, available, change, items: weekAllocation(stats, days) };
}
