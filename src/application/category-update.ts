import type { App, TFile, Vault } from "obsidian";
import { dailyFiles } from "../integrations/daily";
import { weeklyFiles } from "../integrations/weekly-notes";
import type { ActivityColor, TaskTimeData } from "../core/types";
import { journalFiles } from "../integrations/journals";
import { updateCategoryText, type CategorySource } from "../notes/category-update";
import type { NoteWrite } from "./schedule-undo";

export type CategoryWrite = NoteWrite & { path: string };

export async function planCategoryUpdates(app: App, data: TaskTimeData, rules: ActivityColor[]) {
  const replacements = new Map<string, string>();
  for (const rule of rules) for (const previous of rule.pendingTags ?? []) replacements.set(previous.toLowerCase(), rule.tag);
  const writes: CategoryWrite[] = [];
  if (!replacements.size) return writes;
  const sources = new Map<TFile, CategorySource>();
  function add(files: TFile[], source: CategorySource) {
    for (const file of files) {
      if (file.extension !== "md") continue;
      if (sources.has(file) && sources.get(file) !== source) throw new Error("Conflicting note sources for " + file.path);
      sources.set(file, source);
    }
  }
  const daily = data.noteSource === "journals";
  const weekly = data.weeklyTasksEnabled && data.weeklyNoteSource === "journals";
  if (daily || weekly) {
    const files = await journalFiles(app, daily ? data.journalName : undefined, weekly ? data.weeklyJournalName : undefined);
    add(files.daily, "daily");
    add(files.weekly, "weekly");
  }
  if (!daily) add(dailyFiles(), "daily");
  if (data.weeklyTasksEnabled && !weekly) {
    add(weeklyFiles(), "weekly");
  }
  if (data.repeatsEnabled && data.repeatNotePath) {
    const file = app.vault.getFileByPath(data.repeatNotePath);
    if (!file) throw new Error("Repeat rules note missing. Check the selected path.");
    add([file], "rules");
  }
  for (const [file, source] of sources) {
    const path = file.path;
    const before = await app.vault.read(file);
    const after = updateCategoryText(before, source, data, replacements);
    if (before !== after) writes.push({ file, path, before, after });
  }
  return writes;
}

/** Pending replacements are checkpointed first so interrupted batches remain readable and safe to retry. */
export async function applyCategoryUpdates(vault: Vault, writes: CategoryWrite[], current: () => boolean) {
  function check(write: CategoryWrite, text: string) {
    if (!current() || write.file.path !== write.path || vault.getFileByPath(write.path) !== write.file || text !== write.before) {
      throw new Error("Note or settings changed. Review " + write.path + " and save again.");
    }
  }
  for (const write of writes) check(write, await vault.read(write.file));
  for (const write of writes) {
    await vault.process(write.file, latest => {
      check(write, latest);
      return write.after;
    });
  }
}
