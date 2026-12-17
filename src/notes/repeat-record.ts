import { splitEol } from "./note";
import { isRepeatDate, type RepeatLink } from "./repeat-link";
import { parseRepeatRules, type RepeatRule } from "./repeat-rules";
import { parseKey } from "../domain/plan";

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

export function linkedRule(text: string, link: RepeatLink) {
  const rule = parseRepeatRules(text).find(item => item.id === link.id);
  if (!rule || !validOccurrence(rule, link.date)) throw new Error("Unknown rule or invalid original occurrence date. Check repeat rules.");
  return rule;
}

/** Change only the named field of the parsed fence, never an example or another series. */
function field(text: string, rule: RepeatRule, name: string, value: string): string {
  const { lines, eol } = splitEol(text);
  let index = rule.fieldStart;
  while (lines[index]?.trim() && !lines[index].startsWith(name + ":")) index++;
  const replace = lines[index]?.startsWith(name + ":") ? 1 : 0;
  lines.splice(index, replace, ...(value ? [name + ": " + value] : []));
  return lines.join(eol);
}

export function reserve(text: string, link: RepeatLink, source: string | null, target: string, scope: string) {
  const rule = linkedRule(text, link);
  if (rule.pending) throw new Error("An interrupted save needs review. Open Repeat settings.");
  if (rule.skipped.has(link.date) || (rule.saved.get(link.date) ?? null) !== source) {
    throw new Error("Occurrence already saved, moved, skipped or unregistered. Check repeat rules.");
  }
  if (source === target) return text;
  if (target !== "skip" && !isRepeatDate(target)) throw new Error("Invalid destination.");
  return field(text, rule, "pending", [link.date, target, scope].join(" "));
}

export function finishReservation(text: string, link: RepeatLink, commit: boolean): string {
  const rule = linkedRule(text, link);
  if (rule.pending?.date !== link.date) throw new Error("Repeat transaction changed. Check repeat rules.");
  const clean = field(text, rule, "pending", "");
  if (!commit) return clean;
  const target = rule.pending.target;
  if (target === "skip") {
    rule.saved.delete(link.date);
    rule.skipped.add(link.date);
  } else rule.saved.set(link.date, target);
  const saved = [...rule.saved].map(([date, day]) => date === day ? date : date + "->" + day);
  const next = field(clean, rule, "saved", saved.join(","));
  return target === "skip" ? field(next, rule, "skipped", [...rule.skipped].join(",")) : next;
}
