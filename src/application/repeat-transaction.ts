import type { TFile, Vault } from "obsidian";
import type { TaskTimeData } from "../core/types";
import { firstOccurrence } from "../domain/recurrence";
import { occurrenceKey, type OccurrenceRef } from "../notes/occurrence";
import { insertRepeatRule } from "../notes/repeat-insert";
import { seriesBlock, type Pattern } from "../notes/repeat-pattern";
import { changeSchedule, finishReservation, reserve } from "../notes/repeat-record";
import { parseRepeatRules } from "../notes/repeat-rules";

export function ruleFile(vault: Vault, data: TaskTimeData) {
  const file = data.repeatsEnabled && data.repeatNotePath && vault.getFileByPath(data.repeatNotePath);
  if (!file) throw new Error("Choose an available repeat rules note in settings.");
  return file;
}

function transactionScope(data: TaskTimeData, target: TFile) {
  return [data.noteSource, data.noteSource === "journals" ? data.journalName : "", data.noteHeading,
    target.path].map(encodeURIComponent).join("|");
}

// Fingerprints let recovery distinguish an interrupted write from a later manual edit
// without putting an identifier in the independent Daily Note entry.
async function fingerprint(text: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function prepareCopy(data: TaskTimeData, file: TFile, before: string, link: OccurrenceRef,
  day: string, target: TFile, original: string, updated: string, series?: { pattern: Pattern; raw: string[] }) {
  if (file.path === target.path) {
    throw new Error("Choose a separate rules note.");
  }
  let base = before;
  if (series) {
    const { block, rule } = seriesBlock(series.pattern, link, series.raw);
    base = insertRepeatRule(before, block, rule, data);
    link = { ...link, date: firstOccurrence(rule) };
  }
  const scope = (series ? "new:" : "") + "copy:" +
    await fingerprint(original) + ":" + await fingerprint(updated) + ":" +
    transactionScope(data, target);
  const pending = reserve(base, link, day, scope);
  return { file, before, pending, after: finishReservation(pending, link, true) };
}

export interface RecoveryPlan {
  before: string;
  after: string;
  summary: string;
  notePath: string;
  noteText: string;
}

/** No daily content is inferred or rewritten during recovery. Ambiguous copies need manual review. */
export async function planRecovery(vault: Vault, data: TaskTimeData, lookup: (day: string) => Promise<TFile | null>): Promise<RecoveryPlan | null> {
  const file = ruleFile(vault, data);
  const before = await vault.read(file);
  const pendingRule = parseRepeatRules(before).find(rule => rule.pending);
  if (!pendingRule?.pending) return null;
  const pending = pendingRule.pending;
  const link = { id: pendingRule.id, date: pending.date };
  const note = await lookup(pending.target);
  if (!note || note.path === file.path || pending.scope !== transactionScope(data, note)) {
    throw new Error("Provider, heading or note path changed. Restore the original settings before recovery.");
  }
  const text = await vault.read(note);
  const digest = await fingerprint(text);
  const commit = digest === pending.after;
  if (!commit && digest !== pending.before) throw new Error("Daily Note changed. Review " + note.path + " before recovery.");
  let after = finishReservation(before, link, commit);
  if (!commit && pending.creating) after = changeSchedule(after, link, "stop");
  const action = commit ? pending.creating && pending.date !== pending.target ? "Finish creating template" : "Record independent copy"
    : pending.creating ? "Disable unfinished template" : "Cancel unfinished change";
  return { before, after, notePath: note.path, noteText: text,
    summary: action + " for " + occurrenceKey(link) + " in " + note.path + ". Only the rules note will change." };
}
