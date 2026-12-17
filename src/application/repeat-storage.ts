import type { TFile, Vault } from "obsidian";
import { repeatNotePath } from "../core/repeat-path";
import { readAllEntries } from "../notes/note-store";
import { validOccurrence } from "../notes/repeat-record";
import { occurrenceKey, repeatLink } from "../notes/repeat-link";
import { parseRepeatRules, REPEAT_NOTE_TEMPLATE } from "../notes/repeat-rules";

/** Never open an existing file for replacement. */
export async function createRepeatNote(vault: Vault, input: string, confirm: (path: string) => Promise<boolean>) {
  const path = repeatNotePath(input);
  if (!path) throw new Error("Choose a Markdown path inside this vault, such as Planning/TaskTime Repeats.md.");
  const check = () => {
    if (vault.getAbstractFileByPath(path)) throw new Error("That path already exists. Choose the existing note or use a different name.");
  };
  check();
  if (!await confirm(path)) return null;
  check();
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) {
    const folder = parts.slice(0, i).join("/");
    if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
  }
  return vault.create(path, REPEAT_NOTE_TEMPLATE);
}

/** Audit only declared dates and destinations. Missing notes must never trigger creation. */
export async function checkRepeatNote(vault: Vault, file: TFile, heading: string, lookup: (date: string) => Promise<TFile | null>) {
  const rules = parseRepeatRules(await vault.read(file));
  const dates = new Set<string>();
  const expected = new Map<string, string>();
  const issues: string[] = [];
  for (const rule of rules) {
    dates.add(rule.start);
    for (const date of [...rule.skipped, ...rule.saved.keys()]) {
      if (!validOccurrence(rule, date)) issues.push("Exception outside the schedule for " + rule.id + " on " + date);
    }
    if (rule.pending) {
      dates.add(rule.pending.date);
      if (rule.pending.target !== "skip") dates.add(rule.pending.target);
      issues.push("Interrupted save for " + rule.id + " on " + rule.pending.date + ". Review recovery.");
    }
    for (const date of rule.skipped) dates.add(date);
    for (const [date, destination] of rule.saved) {
      dates.add(date);
      dates.add(destination);
      expected.set(occurrenceKey({ id: rule.id, date }), destination);
    }
  }
  const seen = new Map<string, string>();
  for (const day of dates) {
    const daily = await lookup(day);
    if (!daily) continue;
    if (daily.path === file.path) throw new Error("Use a separate rules note outside your daily schedule.");
    for (const entry of readAllEntries(await vault.read(daily), heading)) {
      const link = repeatLink(entry.raw[0]);
      if (!link) {
        if (entry.raw[0].includes("<!-- tasktime:repeat=")) issues.push("Invalid repeat reference in " + daily.path);
        continue;
      }
      const key = occurrenceKey(link);
      if (seen.has(key)) issues.push("Duplicate occurrence " + key + " in " + seen.get(key) + " and " + day);
      else seen.set(key, day);
      if (!expected.has(key)) issues.push("Unrecorded occurrence " + key + " in " + day);
      else if (expected.get(key) !== day) issues.push("Unexpected destination for " + key + " in " + day);
    }
  }
  for (const [key, day] of expected) {
    if (!seen.has(key)) issues.push("Missing occurrence " + key + " expected in " + day);
  }
  return { rules: rules.length, saved: expected.size, issues };
}
