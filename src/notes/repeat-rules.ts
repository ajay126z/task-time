import { validActivityInput } from "../domain/activity-input";
import { firstOccurrence } from "../domain/recurrence";
import { parseKey } from "../domain/plan";
import { readAllEntries, type NoteEntry } from "./note-store";
import { isRepeatDate, ruleId } from "./occurrence";
import { splitEol } from "./note";

export interface RepeatRule {
  fieldStart: number;
  previous?: string;
  lastDay?: boolean;
  inherited?: Set<string>;
  pending?: { date: string; target: string; creating: boolean; before: string; after: string; scope: string };
  id: string;
  start: string;
  frequency: "daily" | "weekly" | "monthly";
  interval: number;
  days: string[];
  weekStart: string;
  stop?: string;
  until?: string;
  count?: number;
  template: NoteEntry;
  generated: Set<string>;
  skipped: Set<string>;
}

const weekdays = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const fields = new Set(["previous", "monthly", "id", "start", "frequency", "interval", "days", "week-start", "until", "count", "stop", "generated", "skipped", "pending"]);
const list = (value?: string) => value ? value.split(",").map(item => item.trim()) : [];

function positive(value: string) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error("Use a positive integer for interval or count.");
  return Number(value);
}

function parseRule(lines: string[], fieldStart: number): RepeatRule {
  const values = new Map<string, string>();
  let i = 0;
  for (; i < lines.length && lines[i].trim(); i++) {
    const pair = lines[i].match(/^([\w-]+):\s*(.+)$/);
    if (pair && !fields.has(pair[1])) throw new Error("Unsupported repeat field “" + pair[1] + "”. Check the template format.");
    if (!pair || !pair[2].trim()) throw new Error("Expected a rule field or a blank line before the template.");
    if (values.has(pair[1])) throw new Error("Duplicate field " + pair[1]);
    values.set(pair[1], pair[2].trim());
  }
  const id = values.get("id") ?? "", start = values.get("start") ?? "", frequency = values.get("frequency");
  if (!ruleId.test(id)) throw new Error("Supply a unique ID using letters, digits, underscores or hyphens.");
  if (!isRepeatDate(start)) throw new Error("Invalid start date. Use YYYY-MM-DD.");
  if (frequency !== "daily" && frequency !== "weekly" && frequency !== "monthly") throw new Error("Choose daily, weekly or monthly.");
  const previous = values.get("previous");
  const lastDay = values.get("monthly") === "last";
  if (values.has("monthly") && (!lastDay || frequency !== "monthly" ||
    new Date(parseKey(start).getFullYear(), parseKey(start).getMonth() + 1, 0).getDate() !== parseKey(start).getDate())) {
    throw new Error("Monthly last-day rules must start on the last day of a month.");
  }
  const stop = values.get("stop");
  if (stop && (!isRepeatDate(stop) || stop < start)) throw new Error("Invalid stop date.");
  const until = values.get("until");
  if (until && (!isRepeatDate(until) || until < start || values.has("count"))) throw new Error("Use either a valid end date on or after the start or an occurrence count.");
  const count = values.has("count") ? positive(values.get("count")!) : undefined;
  const interval = positive(values.get("interval") ?? "1");
  const days = list(values.get("days"));
  const weekStart = values.get("week-start") ?? "MO";
  const first = weekdays[parseKey(start).getDay()];
  if (frequency !== "weekly" && (days.length || values.has("week-start"))) throw new Error("Day selections require weekly frequency.");
  if (frequency === "weekly" && !days.length) days.push(first);
  if (!weekdays.includes(weekStart) || days.some(day => !weekdays.includes(day)) || new Set(days).size !== days.length) {
    throw new Error("Invalid or duplicate weekday.");
  }
  const generated = new Set<string>(), skipped = new Set<string>();
  for (const field of ["generated", "skipped"]) {
    for (const date of list(values.get(field))) {
      if (!isRepeatDate(date) || date < start || (until && date > until) || generated.has(date) || skipped.has(date)) {
        throw new Error("Invalid or conflicting exception " + date);
      }
      (field === "generated" ? generated : skipped).add(date);
    }
  }
  const body = lines.slice(i).join("\n").replace(/^\s*\n/, "").trimEnd();
  const entries = readAllEntries("## Template\n" + body, "Template");
  const template = entries[0];
  if (entries.length !== 1 || template.raw.join("\n") !== body || template.done ||
    (!template.allDay && !validActivityInput(start, template.start, template.duration))) {
    throw new Error("Provide one unchecked task or timed event with optional indented items.");
  }
  if (body.includes("🔁")) throw new Error("Remove existing recurrence markers from this template.");
  const rule: RepeatRule = { id, fieldStart, previous, lastDay, start, stop, frequency, interval, days, weekStart, count, until, generated, skipped, template };
  const firstDate = firstOccurrence(rule);
  if (values.has("pending")) {
    const parts = values.get("pending")!.match(/^(\S+) (\S+) (new:)?copy:([a-f0-9]{64}):([a-f0-9]{64}):(\S+)$/);
    if (!parts) throw new Error("Invalid pending copy. Review the rules note.");
    const [, date, target, creating, before, after, scope] = parts;
    if (!isRepeatDate(date) || !isRepeatDate(target) || generated.has(date) || skipped.has(date) ||
        (creating && (date !== firstDate || (target !== firstDate && target !== start)))) throw new Error("Invalid pending copy date.");
    rule.pending = { date, target, creating: !!creating, before, after, scope };
  }
  return rule;
}

/** Ignore examples inside longer fences and unrelated Markdown. No partial result on errors. */
export function parseRepeatRules(text: string): RepeatRule[] {
  const { lines } = splitEol(text);
  const result: RepeatRule[] = [];
  const ids = new Set<string>();
  let i = 0;
  if (lines[0]?.trim() === "---") {
    i = lines.findIndex((line, index) => index > 0 && /^(---|\.\.\.)\s*$/.test(line));
    if (i < 0) throw new Error("Unclosed frontmatter.");
  }
  for (; i < lines.length; i++) {
    const opening = lines[i].match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!opening) continue;
    const first = i, marker = opening[1];
    for (++i; i < lines.length; i++) {
      const close = lines[i].match(/^ {0,3}(`+|~+)\s*$/);
      if (close?.[1].startsWith(marker)) break;
    }
    if (opening[2].trim() !== "tasktime-repeat") continue;
    try {
      if (i >= lines.length) throw new Error("Unclosed rule block.");
      const rule = parseRule(lines.slice(first + 1, i), first + 1);
      if (ids.has(rule.id)) throw new Error("Duplicate rule ID " + rule.id);
      ids.add(rule.id);
      result.push(rule);
    } catch (error) {
      throw new Error("Line " + (first + 1) + " · " + (error instanceof Error ? error.message : String(error)));
    }
  }
  // Carry generated and skipped dates forward across template revisions.
  const byId = new Map(result.map(rule => [rule.id, rule]));
  const parents = new Set<string>();
  for (const rule of result) {
    if (!rule.previous) continue;
    if (parents.has(rule.previous)) throw new Error("A repeat segment cannot have two successors.");
    parents.add(rule.previous);
    const visited = new Set([rule.id]);
    const inherited = new Set<string>();
    let child = rule;
    while (child.previous) {
      const parent = byId.get(child.previous);
      if (!parent?.stop || parent.stop > child.start || visited.has(parent.id)) throw new Error("Invalid repeat history for " + rule.id);
      visited.add(parent.id);
      for (const date of [...parent.generated, ...parent.skipped]) {
        if (date >= rule.start) inherited.add(date);
      }
      child = parent;
    }
    for (const date of inherited) {
      if (rule.generated.has(date) || rule.skipped.has(date)) throw new Error("Duplicate exception across repeat segments on " + date);
    }
    rule.inherited = inherited;
  }
  return result;
}

export const REPEAT_NOTE_TEMPLATE = [
  "# TaskTime Repeats", "",
  "## Repeating entries", "",
  "Place one tasktime-repeat block here per series. Use a different ID for each series.", "",
  "## Example", "",
  "Copy the inner block, including its three backticks, into Repeating entries. Edit the dates and title.",
  "Use an unchecked checkbox for a task or a plain timed bullet for an event. Browsing active rules does not create Daily Notes.", "",
  "````markdown", "```tasktime-repeat",
  "id: team-meeting", "start: 2026-12-14", "frequency: weekly", "interval: 1", "week-start: MO", "days: MO,WE,FR", "",
  "- 09:00 - 09:30 Team meeting", "  - Review agenda", "```", "````", "",
].join("\n");
