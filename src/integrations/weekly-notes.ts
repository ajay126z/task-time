import { moment } from "./moment";

import type { App, TFile } from "obsidian";
import { appHasWeeklyNotesPluginLoaded, WeeklyNotesFolderMissingError, createWeeklyNote, getAllWeeklyNotes, getWeeklyNote } from "obsidian-daily-notes-interface";
import { weeklyJournalFile } from "./journals";
import { parseKey } from "../domain/plan";
export interface WeeklyContext { app: App; weeklyNoteSource: "periodic" | "journals"; weeklyJournalName: string }
export async function weeklyNote(start: string, context: WeeklyContext, create = false): Promise<TFile | null> {
  if (context.weeklyNoteSource === "journals") return weeklyJournalFile(context.app, context.weeklyJournalName, start, create);
  if (!appHasWeeklyNotesPluginLoaded()) throw new Error("Enable weekly notes in Periodic Notes before using weekly tasks.");
  const date = moment(parseKey(start));
  if (date.clone().startOf("week").format("YYYY-MM-DD") !== start) throw new Error("Match TaskTime's week start to your Periodic Notes calendar week start.");
  let existing: TFile | null = null;
  try { existing = getWeeklyNote(date, getAllWeeklyNotes()); }
  catch (error) { if (!(error instanceof WeeklyNotesFolderMissingError)) throw error; }
  return existing ?? (create ? await createWeeklyNote(date) ?? null : null);
}

export function weeklyFiles() {
  if (!appHasWeeklyNotesPluginLoaded()) throw new Error("Enable Periodic Notes to update weekly tasks.");
  return Object.values(getAllWeeklyNotes());
}
