import type { RepeatRule } from "../notes/repeat-rules";
import { isRepeatDate } from "../notes/occurrence";
import { addDays, dateKey, parseKey } from "./plan";

export const dayCodes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

// A cycle starts at the lower bound, partway through its first active week.
// Weekdays earlier in that week belong to the next active week.
function cycle(rule: RepeatRule) {
  if (rule.frequency === "daily") return { width: rule.interval, offsets: [0] };
  const width = rule.interval * 7;
  const origin = dayCodes.indexOf(rule.weekStart);
  const offset = (day: number) => (day - origin + 7) % 7;
  const start = offset(parseKey(rule.start).getDay());
  const offsets = rule.days.map(code => {
    const delta = offset(dayCodes.indexOf(code)) - start;
    return delta < 0 ? delta + width : delta;
  }).sort((a, b) => a - b);
  return { width, offsets };
}

function shifted(start: string, days: number) {
  const result = addDays(start, days);
  if (!isRepeatDate(result)) throw new Error("Occurrence exceeds the supported date range.");
  return result;
}

export function firstOccurrence(rule: RepeatRule) {
  const first = rule.frequency === "weekly" ? shifted(rule.start, cycle(rule).offsets[0]) : rule.start;
  if (rule.until && first > rule.until) throw new Error("No selected weekday falls in this date range.");
  return first;
}

/** The final scheduled date before manual skips. Never expand an entire weekly schedule. */
export function lastOccurrence(rule: RepeatRule): string | undefined {
  if (!rule.count && !rule.until) return;
  if (rule.frequency === "monthly") {
    const start = parseKey(rule.start);
    let last = rule.start, seen = 1;
    for (let step = rule.interval; seen < (rule.count ?? Infinity); step += rule.interval) {
      const month = start.getMonth() + step;
      const d = new Date(start.getFullYear(), month + (rule.lastDay ? 1 : 0), rule.lastDay ? 0 : start.getDate());
      if (!Number.isFinite(d.getTime()) || d.getFullYear() > 9999) {
        if (rule.until) return last;
        throw new Error("Occurrence exceeds the supported date range.");
      }
      if (rule.until && dateKey(d) > rule.until) break;
      if (!rule.lastDay && d.getDate() !== start.getDate()) continue;
      last = dateKey(d);
      seen++;
    }
    return last;
  }
  const { width, offsets } = cycle(rule);
  if (rule.count) {
    const index = rule.count - 1;
    return shifted(rule.start, Math.floor(index / offsets.length) * width + offsets[index % offsets.length]);
  }
  const days = (Date.parse(rule.until!) - Date.parse(rule.start)) / 86400000;
  const end = Math.max(...offsets.map(offset => offset + Math.floor((days - offset) / width) * width));
  return shifted(rule.start, end);
}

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
  const { width, offsets } = cycle(rule);
  const index = offsets.indexOf(days % width);
  return index < 0 ? 0 : Math.floor(days / width) * offsets.length + index + 1;
}

export function validOccurrence(rule: RepeatRule, date: string): boolean {
  const position = occurrenceNumber(rule, date);
  return position > 0 && position <= (rule.count ?? Infinity);
}
