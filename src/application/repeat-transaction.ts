import type { TFile, Vault } from "obsidian";
import type { TaskTimeData } from "../core/types";
import { readAllEntries } from "../notes/note-store";
import { occurrenceKey, repeatLink, type RepeatLink } from "../notes/repeat-link";
import { seriesBlock, type Pattern } from "../notes/repeat-pattern";
import { changeSchedule, finishReservation, linkedRule, reserve } from "../notes/repeat-record";
import { parseRepeatRules } from "../notes/repeat-rules";

export function ruleFile(vault: Vault, data: TaskTimeData) {
  const file = data.repeatsEnabled && data.repeatNotePath && vault.getFileByPath(data.repeatNotePath);
  if (!file) throw new Error("Choose an available repeat rules note in settings.");
  return file;
}

export function countCopies(text: string, heading: string, link: RepeatLink) {
  const matches = readAllEntries(text, heading).filter(entry => {
    const ref = repeatLink(entry.raw[0]);
    return ref && occurrenceKey(ref) === occurrenceKey(link);
  });
  // A hidden or malformed duplicate is unsafe even outside the current schedule heading.
  const markers = text.split("<!-- tasktime:repeat=" + link.id + ";date=" + link.date).length - 1;
  if (markers !== matches.length || matches.length > 1) throw new Error("Ambiguous occurrence " + occurrenceKey(link) + ". Review the Daily Note.");
  return matches.length;
}

export function transactionScope(data: TaskTimeData, source?: TFile | null, target?: TFile | null) {
  return [data.noteSource, data.noteSource === "journals" ? data.journalName : "", data.noteHeading,
    source?.path ?? "", target?.path ?? ""].map(encodeURIComponent).join("|");
}

export async function prepareRepeat(vault: Vault, data: TaskTimeData, link: RepeatLink, from: string | null,
  to: string, source: TFile | null, target: TFile, sourceText: string, targetText: string) {
  const file = ruleFile(vault, data);
  if (file.path === source?.path || file.path === target.path) throw new Error("Repeat rules and schedule must use separate notes.");
  const before = await vault.read(file);
  const pending = reserve(before, link, from, to, transactionScope(data, source, to === "skip" ? null : target));
  if (source && !countCopies(sourceText, data.noteHeading, link)) throw new Error("Occurrence missing from the original note.");
  if (target.path !== source?.path && countCopies(targetText, data.noteHeading, link)) {
    throw new Error("The destination already contains this occurrence.");
  }
  const after = before === pending ? before : finishReservation(pending, link, true);
  return { file, before, pending, after };
}

export async function prepareSeries(vault: Vault, data: TaskTimeData, link: RepeatLink, pattern: Pattern,
  raw: string[], target: TFile, targetText: string) {
  const file = ruleFile(vault, data);
  if (file.path === target.path || countCopies(targetText, data.noteHeading, link)) throw new Error("Choose a separate rules note.");
  const before = await vault.read(file);
  const eol = before.includes("\r\n") ? "\r\n" : "\n";
  const { block } = seriesBlock(pattern, link, raw);
  const appended = before + (before ? eol + eol : "") + block.replaceAll("\n", eol) + eol;
  const pending = reserve(appended, link, null, link.date, "new:" + transactionScope(data, null, target));
  return { file, before, pending, after: finishReservation(pending, link, true) };
}

export interface RecoveryPlan {
  before: string;
  after: string;
  summary: string;
  snapshots: Map<string, string>;
}

/** No daily content is inferred or rewritten during recovery. Ambiguous copies need manual review. */
export async function planRecovery(vault: Vault, data: TaskTimeData, lookup: (day: string) => Promise<TFile | null>): Promise<RecoveryPlan | null> {
  const file = ruleFile(vault, data);
  const before = await vault.read(file);
  const pendingRule = parseRepeatRules(before).find(rule => rule.pending);
  if (!pendingRule?.pending) return null;
  const { date, target, scope } = pendingRule.pending;
  const link = { id: pendingRule.id, date };
  const from = linkedRule(before, link).saved.get(date);
  const source = from ? await lookup(from) : null;
  const destination = target === "skip" ? null : await lookup(target);
  if ((from && !source) || (target !== "skip" && !destination) || scope.replace(/^new:/, "") !== transactionScope(data, source, destination)) {
    throw new Error("Provider, heading or note path changed. Restore the original settings and notes before recovery.");
  }
  const snapshots = new Map<string, string>();
  const present = async (note: TFile | null) => {
    if (!note) return false;
    const text = await vault.read(note);
    snapshots.set(note.path, text);
    return !!countCopies(text, data.noteHeading, link);
  };
  const oldCopy = await present(source), newCopy = await present(destination);
  if (oldCopy && newCopy) throw new Error("Both notes contain " + occurrenceKey(link) + ". Review " + from + " and " + target + ", keep one copy, then retry.");
  if (from && !oldCopy && destination && !newCopy) throw new Error("Neither note contains " + occurrenceKey(link) + ". Restore a copy before recovery.");
  const commit = target === "skip" ? !oldCopy : newCopy;
  const action = commit ? target === "skip" ? "Record as skipped" : "Record the copy on " + target : "Cancel the unfinished change";
  const creating = scope.startsWith("new:") && !commit;
  const resolved = finishReservation(before, link, commit);
  return { before, after: creating ? changeSchedule(resolved, link, "stop") : resolved, snapshots,
    summary: occurrenceKey(link) + " · " + (creating ? "Disable the unfinished series" : action) + ". Only the repeat rules note will change." };
}
