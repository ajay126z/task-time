import { ruleId, type OccurrenceRef } from "./occurrence";
import { parseRepeatRules, type RepeatRule } from "./repeat-rules";
import { addDays, dateKey, parseKey } from "../domain/plan";
import { validOccurrence } from "../domain/recurrence";

export type Pattern = Pick<RepeatRule, "lastDay" | "frequency" | "days" | "interval" | "weekStart" | "until" | "count">;
export const dayCodes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export function seriesBlock(pattern: Pattern, link: OccurrenceRef, raw: string[]) {
  if (!ruleId.test(link.id)) throw new Error("Enter a valid rule ID using letters, digits, underscores or hyphens.");
  const fields = ["id: " + link.id, "start: " + link.date, "frequency: " + pattern.frequency, "interval: " + pattern.interval];
  if (pattern.lastDay) fields.push("monthly: last");
  if (pattern.frequency === "weekly") {
    if (!pattern.days.length) throw new Error("Select at least one weekday.");
    fields.push("week-start: " + pattern.weekStart, "days: " + pattern.days.join(","));
  }
  if (pattern.until !== undefined) fields.push("until: " + pattern.until);
  if (pattern.count !== undefined) fields.push("count: " + pattern.count);
  // A saved first item keeps its own status and block IDs. Future dates start fresh.
  const template = raw.map(line => line.replace(/\s+\^[\w-]+\s*$/, "")
    .replace(/^(\s*(?:[-*+]|\d+[.)])\s+)\[[xX]\]/, "$1[ ]"));
  const block = ["```tasktime-repeat", ...fields, "", ...template, "```"].join("\n");
  const rules = parseRepeatRules(block);
  if (rules.length !== 1 || rules[0].template.raw.join("\n") !== template.join("\n")) throw new Error("Invalid repeat template.");
  return { block, rule: rules[0] };
}

/** Jump directly to the active period near the requested date. */
export function previewDates(rule: RepeatRule, from = rule.start, limit = 3, plannedOnly = false) {
  const dates: string[] = [];
  const start = parseKey(rule.start), cursor = parseKey(from);
  const offset = (start.getDay() - dayCodes.indexOf(rule.weekStart) + 7) % 7;
  const width = rule.frequency === "weekly" ? 7 : 1;
  const elapsed = (Date.parse(from) - Date.parse(rule.start)) / 86400000;
  const units = rule.frequency === "monthly"
    ? (cursor.getFullYear() - start.getFullYear()) * 12 + cursor.getMonth() - start.getMonth()
    : (elapsed + (width === 7 ? offset : 0)) / width;
  const first = Math.max(0, Math.floor(units / rule.interval));
  const exceptions = rule.generated.size + rule.skipped.size + (rule.inherited?.size ?? 0);
  // Allow for missing month ends, including the leap-year gap around a century.
  const bound = first + 10 * (limit + exceptions + 2);
  for (let n = first; n < bound && dates.length < limit; n++) {
    const step = rule.interval * n;
    if (step > 3660000) break;
    for (let i = 0; i < width && dates.length < limit; i++) {
      let date: string;
      if (rule.frequency === "monthly") {
        const d = new Date(start.getFullYear(), start.getMonth() + step + (rule.lastDay ? 1 : 0), rule.lastDay ? 0 : start.getDate());
        if (d.getFullYear() > 9999 || !Number.isFinite(d.getTime())) return dates;
        if (!rule.lastDay && d.getDate() !== start.getDate()) continue;
        date = dateKey(d);
      } else {
        date = addDays(rule.start, step * width + i - (width === 7 ? offset : 0));
      }
      if (date < from || date < rule.start) continue;
      if ((rule.stop && date >= rule.stop) || (rule.until && date > rule.until)) return dates;
      if (!validOccurrence(rule, date)) {
        if (rule.frequency !== "weekly" || rule.days.includes(dayCodes[parseKey(date).getDay()])) return dates;
        continue;
      }
      if (plannedOnly && (rule.generated.has(date) || rule.inherited?.has(date) || rule.skipped.has(date) || rule.pending?.date === date)) continue;
      dates.push(date);
    }
  }
  return dates;
}
