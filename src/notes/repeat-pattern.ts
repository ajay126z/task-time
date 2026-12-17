import type { RepeatLink } from "./repeat-link";
import { parseRepeatRules, type RepeatRule } from "./repeat-rules";
import { addDays, dateKey, parseKey } from "../domain/plan";
import { validOccurrence } from "../domain/recurrence";

export type Pattern = Pick<RepeatRule, "frequency" | "days" | "interval" | "weekStart" | "until" | "count">;
export const dayCodes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

export function seriesBlock(pattern: Pattern, link: RepeatLink, raw: string[]) {
  const fields = ["id: " + link.id, "start: " + link.date, "frequency: " + pattern.frequency, "interval: " + pattern.interval];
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

/** Jump by active periods, including partial first weeks and sparse month ends. */
export function previewDates(rule: RepeatRule) {
  const dates: string[] = [];
  const start = parseKey(rule.start);
  const offset = (start.getDay() - dayCodes.indexOf(rule.weekStart) + 7) % 7;
  for (let n = 0; n < 36 && dates.length < Math.min(3, rule.count ?? 3); n++) {
    const step = rule.interval * n;
    if (step > 3660000) break;
    if (rule.frequency === "monthly") {
      const d = new Date(start.getFullYear(), start.getMonth() + step, start.getDate());
      if (d.getFullYear() > 9999 || !Number.isFinite(d.getTime())) break;
      if (validOccurrence(rule, dateKey(d))) dates.push(dateKey(d));
    } else {
      const width = rule.frequency === "weekly" ? 7 : 1;
      for (let i = 0; i < width && dates.length < 3; i++) {
        const date = addDays(rule.start, step * width + i - (width === 7 ? offset : 0));
        if (validOccurrence(rule, date)) dates.push(date);
      }
    }
  }
  return dates;
}
