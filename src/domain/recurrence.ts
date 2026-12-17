import type { RepeatRule } from "../notes/repeat-rules";
import { isRepeatDate } from "../notes/repeat-link";
import { parseKey } from "./plan";

const weekdays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

/** Validate one identity without projecting a schedule. Calendar days are independent of DST. */
export function validOccurrence(rule: RepeatRule, date: string): boolean {
  if (!isRepeatDate(date) || date < rule.start || (rule.until && date > rule.until)) return false;
  const start = parseKey(rule.start), end = parseKey(date);
  const days = (Date.parse(date) - Date.parse(rule.start)) / 86400000;
  const limit = rule.count ?? Infinity;
  if (rule.frequency === "daily") return days % rule.interval === 0 && days / rule.interval < limit;
  if (rule.frequency === "monthly") {
    const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
    if (end.getDate() !== start.getDate() || months % rule.interval) return false;
    if (!rule.count || start.getDate() <= 28) return months / rule.interval < limit;
    // Nonexistent dates (for example February 31) do not use up a count.
    let prior = 0;
    for (let i = 0; i < months; i += rule.interval) {
      if (new Date(start.getFullYear(), start.getMonth() + i, start.getDate()).getDate() === start.getDate() && ++prior >= limit) return false;
    }
    return true;
  }
  const offset = (day: number) => (day - weekdays.indexOf(rule.weekStart) + 7) % 7;
  const first = offset(start.getDay()), last = offset(end.getDay());
  const week = Math.floor((days + first) / 7);
  if (week % rule.interval || !rule.days.includes(weekdays[end.getDay()])) return false;
  const before = (n: number) => rule.days.filter(day => offset(weekdays.indexOf(day)) < n).length;
  return week / rule.interval * rule.days.length + before(last) - before(first) < limit;
}
