import { splitEol } from "./note";
import { isRepeatDate, type OccurrenceRef } from "./occurrence";
import { parseRepeatRules, type RepeatRule } from "./repeat-rules";
import { validOccurrence } from "../domain/recurrence";
export { validOccurrence };

export function occurrenceRule(text: string, link: OccurrenceRef) {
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

export function reserve(text: string, link: OccurrenceRef, target: string, scope: string) {
  const rule = occurrenceRule(text, link);
  if (rule.pending) throw new Error("An interrupted save needs review. Open Repeat settings.");
  if (rule.stop && link.date >= rule.stop) throw new Error("This series has stopped.");
  if (rule.generated.has(link.date) || rule.inherited?.has(link.date) || rule.skipped.has(link.date)) {
    throw new Error("Occurrence already generated or skipped. Check repeat rules.");
  }
  if (!isRepeatDate(target)) throw new Error("Invalid destination.");
  return field(text, rule, "pending", [link.date, target, scope].join(" "));
}

export function changeSchedule(text: string, link: OccurrenceRef, action: "skip" | "undo" | "stop") {
  const rule = occurrenceRule(text, link);
  if (rule.pending || (action !== "undo" && rule.stop && link.date >= rule.stop)) throw new Error("This series is pending recovery or already stopped.");
  if (action === "stop") return field(text, rule, "stop", link.date);
  if (rule.generated.has(link.date) || rule.inherited?.has(link.date) || rule.skipped.has(link.date) !== (action === "undo")) {
    throw new Error("This occurrence changed. Refresh the calendar.");
  }
  if (action === "skip") rule.skipped.add(link.date);
  else rule.skipped.delete(link.date);
  return field(text, rule, "skipped", [...rule.skipped].join(","));
}

export function finishReservation(text: string, link: OccurrenceRef, commit: boolean): string {
  const rule = occurrenceRule(text, link);
  if (rule.pending?.date !== link.date) throw new Error("Repeat transaction changed. Check repeat rules.");
  const clean = field(text, rule, "pending", "");
  // An existing entry outside the selected weekdays stays independent.
  if (!commit || (rule.pending.creating && rule.pending.target !== link.date)) return clean;
  rule.generated.add(link.date);
  return field(clean, rule, "generated", [...rule.generated].sort().join(","));
}
