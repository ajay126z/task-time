import type { Vault } from "obsidian";
import type { Activity, TaskTimeData } from "../core/types";
import { nestedDraft } from "../notes/children";
import { validOccurrence } from "../domain/recurrence";
import type { NoteEntry } from "../notes/note-store";
import { occurrenceKey } from "../notes/occurrence";
import { parseRepeatRules, type RepeatRule } from "../notes/repeat-rules";
import { ruleFile } from "./repeat-transaction";

export function ruleVersion(rule: RepeatRule, path: string) {
  return JSON.stringify([path, rule.start, rule.frequency, rule.interval, rule.days, rule.weekStart,
    rule.until, rule.count, rule.stop, rule.previous, rule.lastDay, rule.template.raw]);
}

function describe(rule: RepeatRule, date: string, path: string) {
  const unit = { daily: "day", weekly: "week", monthly: "month" }[rule.frequency];
  const cadence = rule.interval === 1 ? "Every " + unit : `Every ${rule.interval} ${unit}s`;
  const days = rule.lastDay ? " · last day" : rule.days.length ? " · " + rule.days.join(", ") : "";
  const template = rule.template.raw.map((line, i) => rule.template.children?.some(c => c.line === i && c.checked)
    ? line.replace(/\[[xX]\]/, "[ ]") : line);
  return { occurrence: { id: rule.id, date }, version: ruleVersion(rule, path),
    nested: nestedDraft(template), description: cadence + days + " · Planned · not in Daily Note yet" };
}

/** Expand only the requested calendar date. Never expose template line numbers or raw Markdown as an editable entry. */
export function mergeDay(date: string, entries: NoteEntry[], rules: RepeatRule[], path = ""): Activity[] {
  if (!rules.length) return entries;
  const items: Activity[] = [...entries];
  for (const rule of rules) {
    const key = occurrenceKey({ id: rule.id, date });
    if (rule.pending?.creating || (rule.stop && date >= rule.stop) || rule.generated.has(date) || rule.inherited?.has(date) || rule.skipped.has(date) ||
        rule.pending?.date === date || !validOccurrence(rule, date)) continue;
    const { name, start, duration, allDay, plainBullet, children } = rule.template;
    items.push({
      id: "repeat:" + key, name, start, duration, allDay, plainBullet,
      done: plainBullet ? undefined : false, repeat: describe(rule, date, path),
      children: children?.map(item => item.checked === undefined ? { ...item } : { ...item, checked: false })
    });
  }
  // Sorted intervals overlap a previous end or the next start. Touching edges are free.
  items.sort((a, b) => a.start - b.start);
  const timed = items.filter(item => !item.allDay);
  let end = 0;
  for (const [index, item] of timed.entries()) {
    const next = timed[index + 1];
    if (item.repeat && (item.start < end || (next && next.start < item.start + item.duration))) {
      item.repeat.conflict = true;
      item.repeat.description += " · Time conflict";
    }
    end = Math.max(end, item.start + item.duration);
  }
  return items;
}

/** One rule snapshot per read batch, with a lazy display cache separate from writable entries. */
export class RepeatPreview {
  private source: string | undefined = "";
  private rules: RepeatRule[] = [];
  private path = "";
  private error = "";
  private days = new Map<string, Activity[]>();

  async refresh(vault: Vault, data: TaskTimeData, report: (message: string) => void, strict = false) {
    const path = data.repeatsEnabled ? data.repeatNotePath : "";
    let rules: RepeatRule[] = [];
    let message = "";
    let source = "";
    try {
      if (path) source = await vault.read(ruleFile(vault, data));
      if (!this.error && path === this.path && source === this.source) return false;
      if (path) rules = parseRepeatRules(source);
    } catch (error) {
      if (strict) throw error;
      message = "Repeat preview unavailable. " + (error instanceof Error ? error.message : String(error));
    }
    if (message && message !== this.error) report(message);
    this.replace(path, rules, message);
    this.source = source;
    return true;
  }

  replace(path: string, rules: RepeatRule[], message = "") {
    this.source = undefined;
    this.error = message;
    this.path = path;
    this.rules = rules;
    this.days.clear();
  }

  display(date: string, entries: NoteEntry[], data: TaskTimeData) {
    if (!data.repeatsEnabled || this.path !== data.repeatNotePath || !this.rules.length) return entries;
    const cached = this.days.get(date);
    if (cached) return cached;
    const items = mergeDay(date, entries, this.rules, this.path);
    this.days.set(date, items);
    return items;
  }

  invalidate(day: string) { this.days.delete(day); }
}
