import type { App, TFile } from "obsidian";

// Narrow structural contract for the public Journals API v1, documented at
// https://github.com/srg-kostyrko/obsidian-journal/blob/main/docs/plugin-api.md
// Resolve at each use: Journals may be loaded/reloaded after TaskTime.
interface JournalNote {
  journal: string;
  date: string;
  endDate: string;
  file: TFile | null;
}
interface Selector { journal?: string; writeType: "day" | "week" }
interface JournalsApi {
  apiVersion: number;
  listJournals(selector: Selector): Promise<readonly { name: string; write: { type: string } }[]>;
  notesFor(selector: Selector, date: string): Promise<readonly JournalNote[]>;
  journalOf(file: TFile): Promise<JournalNote | null>;
  ensureNote(selector: Selector, date: string, options: { confirm: boolean; prompt: boolean }): Promise<{ note: JournalNote }>;
}

function apiFor(app: App): JournalsApi {
  const api = (app as App & { plugins?: { plugins?: { journals?: { api?: JournalsApi } } } }).plugins?.plugins?.journals?.api;
  if (!api || api.apiVersion !== 1) throw new Error("Enable a Journals version with public API v1 to sync journal notes.");
  return api;
}
export async function dailyJournals(app: App): Promise<string[]> {
  return (await apiFor(app).listJournals({ writeType: "day" }))
    .filter((j) => j.write.type === "day").map((j) => j.name).sort();
}
async function selected(app: App, journal: string, type: "day" | "week" = "day") {
  if (!journal) throw new Error(type === "week" ? "Choose a weekly journal in TaskTime settings." : "Choose a daily journal in TaskTime settings.");
  const api = apiFor(app);
  const selector: Selector = { journal, writeType: type };
  const matches = await api.listJournals(selector);
  if (matches.length !== 1 || matches[0].name !== journal || matches[0].write.type !== type) {
    throw new Error(`${type === "week" ? "Weekly" : "Daily"} journal “${journal}” is unavailable. Select a ${type === "week" ? "weekly" : "daily"} journal in TaskTime settings.`);
  }
  return { api, selector };
}
export async function journalFile(app: App, journal: string, date: string, create = false, interactive = false): Promise<TFile | null> {
  const { api, selector } = await selected(app, journal);
  const notes = await api.notesFor(selector, date);
  if (notes.length > 1) throw new Error("Journals returned multiple notes for this day; sync stopped.");
  const note = notes[0];
  if (note && (note.journal !== journal || note.date !== date || note.endDate !== date)) {
    throw new Error("Journals returned a different period; sync stopped.");
  }
  if (note?.file) return note.file;
  if (!create) return null;
  // Background sync never prompts. Explicitly confirmed moves allow Journals
  // to ask template/path questions before creating the destination note.
  try {
    const result = await api.ensureNote(selector, date, { confirm: false, prompt: interactive });
    if (result.note.journal !== journal || result.note.date !== date || result.note.endDate !== date) {
      throw new Error("Journals created a different period; sync stopped.");
    }
    return result.note.file;
  } catch (error) {
    if ((error as { code?: string }).code === "prompts-required") {
      throw new Error("Create this daily note in Journals and answer its questions, then sync again.");
    }
    throw error;
  }
}
/** A changed frontmatter date can move an existing file into a different cached period.
 * This is a routing hint only. Normal provider lookup still verifies the canonical file. */
export async function journalPeriod(app: App, file: TFile) {
  return apiFor(app).journalOf(file);
}

export async function journalDate(app: App, journal: string, file: TFile): Promise<string | null> {
  const { api } = await selected(app, journal);
  const note = await api.journalOf(file);
  if (!note || note.journal !== journal || note.date !== note.endDate || note.file?.path !== file.path) return null;
  // Exclude conflict copies/non-canonical files and notelets.
  const canonical = await journalFile(app, journal, note.date);
  return canonical?.path === file.path ? note.date : null;
}

export async function weeklyJournals(app: App): Promise<string[]> {
  return (await apiFor(app).listJournals({ writeType: "week" })).filter(j => j.write.type === "week").map(j => j.name).sort();
}
export async function weeklyJournalFile(app: App, journal: string, start: string, create = false): Promise<TFile | null> {
  if (!journal) throw new Error("Choose a weekly journal in TaskTime settings.");
  const { api, selector } = await selected(app, journal, "week");
  const notes = await api.notesFor(selector, start);
  const validate = (note: JournalNote) => {
    const end = new Date(`${start}T12:00:00`); end.setDate(end.getDate() + 6);
    const endKey = `${end.getFullYear()}-${String(end.getMonth()+1).padStart(2,"0")}-${String(end.getDate()).padStart(2,"0")}`;
    if (note.journal !== journal || note.date !== start || note.endDate !== endKey) throw new Error("Match TaskTime's week start to the selected Journals weekly period.");
    return note.file;
  };
  if (notes.length > 1) throw new Error("Journals returned multiple weekly notes; sync stopped.");
  if (notes[0]) { const file = validate(notes[0]); if (file) return file; }
  if (!create) return null;
  return validate((await api.ensureNote(selector, start, { confirm: false, prompt: true })).note);
}

/** Resolve each file once and accept only the selected journal's canonical period. */
export async function journalFiles(app: App, day?: string, week?: string) {
  const api = apiFor(app);
  if (day !== undefined) await selected(app, day);
  if (week !== undefined) await selected(app, week, "week");
  const daily: TFile[] = [], weekly: TFile[] = [];
  for (const file of app.vault.getMarkdownFiles()) {
    const note = await api.journalOf(file);
    if (!note || note.file?.path !== file.path) continue;
    if (note.journal === day && (await journalFile(app, day, note.date))?.path === file.path) daily.push(file);
    if (note.journal === week && (await weeklyJournalFile(app, week, note.date))?.path === file.path) weekly.push(file);
  }
  return { daily, weekly };
}
