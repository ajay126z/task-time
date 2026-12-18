import type { RepeatRule } from "../notes/repeat-rules";
import { isRepeatDate } from "../notes/repeat-link";
import { parseKey } from "./plan";

const weekdays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** One-based calendar position before skips, moves and segment cutoffs. */
export function occurrenceNumber(rule: RepeatRule, date: string): number {
  if (!isRepeatDate(date) || date < rule.start || (rule.until && date > rule.until)) return 0;
  const start = parseKey(rule.start), end = parseKey(date);
  const days = (Date.parse(date) - Date.parse(rule.start)) / 86400000;
  if (rule.frequency === "daily") return days % rule.interval === 0 ? days / rule.interval + 1 : 0;
  if (rule.frequency === "monthly") {
    const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
    const target = rule.lastDay ? new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate() : start.getDate();
    if (end.getDate() !== target || months % rule.interval) return 0;
    if (rule.lastDay || start.getDate() <= 28) return months / rule.interval + 1;
    // Nonexistent dates (for example February 31) do not use up a count.
    let prior = 0;
    for (let i = 0; i < months; i += rule.interval) {
      if (new Date(start.getFullYear(), start.getMonth() + i, start.getDate()).getDate() === start.getDate()) prior++;
    }
    return prior + 1;
  }
  const offset = (day: number) => (day - weekdays.indexOf(rule.weekStart) + 7) % 7;
  const first = offset(start.getDay()), last = offset(end.getDay());
  const week = Math.floor((days + first) / 7);
  if (week % rule.interval || !rule.days.includes(weekdays[end.getDay()])) return 0;
  const before = (n: number) => rule.days.filter(day => offset(weekdays.indexOf(day)) < n).length;
  return week / rule.interval * rule.days.length + before(last) - before(first) + 1;
}

export function validOccurrence(rule: RepeatRule, date: string): boolean {
  const position = occurrenceNumber(rule, date);
  return position > 0 && position <= (rule.count ?? Infinity);
}
