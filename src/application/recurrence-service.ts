import type { Vault } from "obsidian";
import type { Activity, TaskTimeData } from "../core/types";
import { nestedDraft } from "../notes/children";
import { validOccurrence } from "../domain/recurrence";
import { findOverlap } from "../domain/plan";
import type { NoteEntry } from "../notes/note-store";
import { occurrenceKey, repeatLink } from "../notes/repeat-link";
import { parseRepeatRules, type RepeatRule } from "../notes/repeat-rules";
import { ruleFile } from "./repeat-transaction";

export function ruleVersion(rule: RepeatRule, path: string) {
  return JSON.stringify([path, rule.start, rule.frequency, rule.interval, rule.days, rule.weekStart,
    rule.until, rule.count, rule.stop, rule.previous, rule.lastDay, rule.template.raw]);
}

function describe(rule: RepeatRule, projected: boolean, date: string, path: string) {
  const unit = { daily: "day", weekly: "week", monthly: "month" }[rule.frequency];
  const cadence = rule.interval === 1 ? "Every " + unit : `Every ${rule.interval} ${unit}s`;
  const days = rule.lastDay ? " · last day" : rule.days.length ? " · " + rule.days.join(", ") : "";
  const state = projected ? "Planned · not in Daily Note yet" : "Saved in Daily Note";
  const template = rule.template.raw.map((line, i) => rule.template.children?.some(c => c.line === i && c.checked)
    ? line.replace(/\[[xX]\]/, "[ ]") : line);
  return { projected, link: { id: rule.id, date }, version: ruleVersion(rule, path),
    nested: projected ? nestedDraft(template) : undefined, description: cadence + days + " · " + state };
}

/** Expand only the requested calendar date. Never expose template line numbers or raw Markdown as an editable entry. */
export function mergeDay(date: string, entries: NoteEntry[], rules: RepeatRule[], path = ""): Activity[] {
  if (!rules.length) return entries;
  const seen = new Set<string>();
  const items: Activity[] = entries.map(entry => {
    const link = repeatLink(entry.raw[0]);
    if (!link) return entry;
    seen.add(occurrenceKey(link));
    // Also suppress an unregistered local copy carrying an earlier segment ID.
    let owner = link.id;
    for (let i = 0; i < rules.length; i++) {
      const successor = rules.find(r => r.previous === owner);
      if (!successor) break;
      owner = successor.id;
      seen.add(occurrenceKey({ id: owner, date: link.date }));
    }
    const rule = rules.find(r => r.id === link.id);
    return rule ? { ...entry, repeat: describe(rule, false, link.date, path) } : entry;
  });
  for (const rule of rules) {
    const key = occurrenceKey({ id: rule.id, date });
    if (rule.pending?.scope.startsWith("new:") || (rule.stop && date >= rule.stop) || seen.has(key) || rule.inherited?.has(date) || rule.saved.has(date) || rule.skipped.has(date) ||
        rule.pending?.date === date || !validOccurrence(rule, date)) continue;
    const { name, start, duration, allDay, plainBullet, children } = rule.template;
    items.push({
      id: "repeat:" + key, name, start, duration, allDay, plainBullet,
      done: plainBullet ? undefined : false, repeat: describe(rule, true, date, path),
      children: children?.map(item => item.checked === undefined ? { ...item } : { ...item, checked: false })
    });
  }
  const timed = items.filter(item => !item.allDay);
  for (const item of timed) {
    if (item.repeat && findOverlap(timed, item.start, item.duration, item.id)) {
      item.repeat.conflict = true;
      item.repeat.description += " · Time conflict";
    }
  }
  return items.sort((a, b) => a.start - b.start);
}

/** One rule snapshot per read batch, with a lazy display cache separate from writable entries. */
export class RepeatPreview {
  private rules: RepeatRule[] = [];
  private path = "";
  private error = "";
  private days = new Map<string, Activity[]>();

  async refresh(vault: Vault, data: TaskTimeData, report: (message: string) => void) {
    const path = data.repeatsEnabled ? data.repeatNotePath : "";
    let rules: RepeatRule[] = [];
    let message = "";
    try {
      if (path) rules = parseRepeatRules(await vault.read(ruleFile(vault, data)));
    } catch (error) {
      message = "Repeat preview unavailable. " + (error instanceof Error ? error.message : String(error));
    }
    if (message && message !== this.error) report(message);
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
