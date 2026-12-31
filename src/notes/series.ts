import type { Activity } from "../core/types";
import { validOccurrence, occurrenceNumber } from "../domain/recurrence";
import { nestedLines } from "./children";
import { insertRepeatRule, type RepeatFormat } from "./repeat-insert";
import { editedLines } from "./note-store";
import { seriesBlock, type Pattern } from "./repeat-pattern";
import { changeSchedule } from "./repeat-record";
import type { RepeatRule } from "./repeat-rules";

export interface SeriesSnapshot { path: string; text: string; rules: RepeatRule[] }
export interface SeriesEdit { snapshot: SeriesSnapshot; rule: RepeatRule; date: string }

export function history(rules: RepeatRule[], rule: RepeatRule) {
  const result = [rule];
  while (rule.previous) {
    const parent = rules.find(r => r.id === rule.previous);
    if (!parent || result.includes(parent)) throw new Error("Invalid series history.");
    result.push(parent);
    rule = parent;
  }
  return result;
}

export function activeSegment(rules: RepeatRule[], rule: RepeatRule, date: string) {
  let current = rule;
  while (current.stop && date >= current.stop) {
    const next = rules.find(r => r.previous === current.id);
    if (!next) return;
    current = next;
  }
  return validOccurrence(current, date) ? current : undefined;
}

export function remainingPattern(rule: RepeatRule, date: string): Pattern {
  if (!validOccurrence(rule, date)) throw new Error("Choose a date in the current schedule.");
  return { ...rule, count: rule.count ? rule.count - occurrenceNumber(rule, date) + 1 : undefined };
}

export function splitSeries(edit: SeriesEdit, start: string, pattern: Pattern, task: Activity, format: RepeatFormat, nested?: string, unit?: string) {
  const { snapshot, date, rule } = edit;
  const chain = history(snapshot.rules, rule);
  if (chain.some(r => r.pending)) throw new Error("Review recovery before editing this series.");
  if (rule.stop || snapshot.rules.some(r => r.previous === rule.id)) throw new Error("Choose the current segment of the series.");
  if (start < date) throw new Error("The new schedule cannot start before " + date + ".");
  const raw = editedLines(rule.template, { ...task, done: false }, "24h", task.plainBullet ? "bullet" : "checkbox");
  if (nested !== undefined) raw.splice(1, raw.length - 1, ...nestedLines(nested, raw, unit));
  const id = crypto.randomUUID();
  const { block, rule: successor } = seriesBlock(pattern, { id, date: start }, raw);
  const closed = changeSchedule(snapshot.text, { id: rule.id, date }, "stop");
  const linked = block.replace("\nstart:", "\nprevious: " + rule.id + "\nstart:");
  return insertRepeatRule(closed, linked, successor, format);
}
