import { moment } from "./moment";
import { journalDate, journalFile } from "./journals";
import type { App } from "obsidian";
import { TFile } from "obsidian";
import {
  appHasDailyNotesPluginLoaded, createDailyNote, getAllDailyNotes, getDailyNote, getDateFromFile,
} from "obsidian-daily-notes-interface";
import { parseKey } from "../domain/plan";

// Provider routing. Journals uses its public API; core Daily Notes and
// Periodic Notes retain obsidian-daily-notes-interface. Never fall back across
// providers: one date must have exactly one selected sync target.

// getAllDailyNotes() walks the whole folder, and sync can ask for several days
// in a row (week view, note edits), so keep the map for a moment.
let cache: { at: number; notes: Record<string, TFile> } | null = null;

function allNotes(): Record<string, TFile> {
  if (cache && Date.now() - cache.at < 3000) return cache.notes;
  cache = { at: Date.now(), notes: getAllDailyNotes() };
  return cache.notes;
}

export function dailyFiles() {
  if (!appHasDailyNotesPluginLoaded()) throw new Error("Enable Daily Notes or Periodic Notes to update daily tasks.");
  return Object.values(getAllDailyNotes());
}

export function invalidateDailyNotes(): void {
  cache = null;
}

export interface DailyContext { app: App; noteSource: "daily" | "journals"; journalName: string }

export async function findDailyNote(date: string, context: DailyContext): Promise<TFile | null> {
  if (context.noteSource === "journals") return journalFile(context.app, context.journalName, date);
  try {
    return getDailyNote(moment(parseKey(date)), allNotes()) ?? null;
  } catch {
    // Daily notes are not configured (or the folder is missing).
    return null;
  }
}

export async function createNoteFor(date: string, context: DailyContext, interactive = false): Promise<TFile | null> {
  if (context.noteSource === "journals") return journalFile(context.app, context.journalName, date, true, interactive);
  try {
    const file = (await createDailyNote(moment(parseKey(date)))) ?? null;
    cache = null;
    return file;
  } catch {
    return null;
  }
}

export async function dateOfNote(file: TFile, context: DailyContext): Promise<string | null> {
  if (context.noteSource === "journals") return journalDate(context.app, context.journalName, file);
  try {
    return getDateFromFile(file, "day")?.format("YYYY-MM-DD") ?? null;
  } catch {
    return null;
  }
}
