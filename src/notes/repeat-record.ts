import { splitEol } from "./note";
import { isRepeatDate, type RepeatLink } from "./repeat-link";
import { parseRepeatRules, type RepeatRule } from "./repeat-rules";
import { validOccurrence } from "../domain/recurrence";
export { validOccurrence };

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
  if (!source && rule.stop && link.date >= rule.stop) throw new Error("This series has stopped.");
  if (rule.inherited?.has(link.date) || rule.skipped.has(link.date) || (rule.saved.get(link.date) ?? null) !== source) {
    throw new Error("Occurrence already saved, moved, skipped or unregistered. Check repeat rules.");
  }
  if (source === target) return text;
  if (target !== "skip" && !isRepeatDate(target)) throw new Error("Invalid destination.");
  return field(text, rule, "pending", [link.date, target, scope].join(" "));
}

export function changeSchedule(text: string, link: RepeatLink, action: "skip" | "undo" | "stop") {
  const rule = linkedRule(text, link);
  if (rule.pending || (action !== "undo" && rule.stop && link.date >= rule.stop)) throw new Error("This series is pending recovery or already stopped.");
  if (action === "stop") return field(text, rule, "stop", link.date);
  if (rule.inherited?.has(link.date) || rule.saved.has(link.date) || rule.skipped.has(link.date) !== (action === "undo")) {
    throw new Error("This occurrence changed. Refresh the calendar.");
  }
  if (action === "skip") rule.skipped.add(link.date);
  else rule.skipped.delete(link.date);
  return field(text, rule, "skipped", [...rule.skipped].join(","));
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
