import type { App, TFile } from "obsidian";
import { Notice } from "obsidian";
import type { Activity, TaskTimeData } from "../core/types";
import { validActivityInput } from "../domain/activity-input";
import { findOverlap } from "../domain/plan";
import { endpointDate, isWeeklyKey, weekDays, weeklyKey, weekStart } from "../domain/weekly";
import { createNoteFor, findDailyNote } from "../integrations/daily";
import { weeklyNote } from "../integrations/weekly-notes";
import { nestedLines, toggleChild } from "../notes/children";
import { sectionLines, serializeNoteBlock, splitEol } from "../notes/note";
import type { NoteEntry } from "../notes/note-store";
import { appendEntry, editedLines, locateEntry, readAllEntries, readEntries, replaceEntry } from "../notes/note-store";
import { locateWeeklyEntry, readWeeklyEntries } from "../notes/weekly-store";
import { confirmDailyNoteCreation } from "../ui/confirm-note";

export interface TaskServiceHost {
  getApp(): App;
  getData(): TaskTimeData;
  onChange(): void;
}

/** Owns the in-memory projections and the single serialized read/write queue. */
export class TaskService {
  private weeklyPlans = new Map<string, NoteEntry[]>();
  private weeklyErrors = new Map<string, string>();
  private plans = new Map<string, NoteEntry[]>();
  private queue: Promise<unknown> = Promise.resolve();
  private revision = 0;
  constructor(private host: TaskServiceHost) { }
  private get app() { return this.host.getApp(); }
  private get data() { return this.host.getData(); }
  getPlan(date: string): Activity[] { return (this.plans.get(date) ?? []).filter((entry) => !entry.allDay); }
  getAllDay(date: string): Activity[] { return (this.plans.get(date) ?? []).filter((entry) => entry.allDay); }
  getWeeklyTasks(start: string): Activity[] { return this.data.weeklyTasksEnabled ? this.weeklyPlans.get(start) ?? [] : []; }
  getWeeklyError(start: string) { return this.weeklyErrors.get(start); }
  resetNoteCache() { this.weeklyPlans.clear(); this.weeklyErrors.clear(); this.revision++; for (const day of this.plans.keys()) this.plans.set(day, []); this.host.onChange(); }
  private acceptsEntry(entry: Activity) {
    return entry.allDay || this.data.timedTaskFormat === "mixed" || !!entry.plainBullet === (this.data.timedTaskFormat === "bullet");
  }
  private signature() { return `${this.revision}\n${this.data.timedTaskFormat}\n${this.data.noteSource}\n${this.data.journalName}\n${this.data.noteHeading}\n${this.data.weeklyTasksEnabled}\n${this.data.weeklyNoteSource}\n${this.data.weeklyJournalName}\n${this.data.weeklyTaskHeading}\n${this.data.weekStartsOn}`; }
  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work);
    this.queue = next.catch(() => { });
    return next;
  }
  private async readDay(date: string) {
    if (isWeeklyKey(date)) {
      const start = endpointDate(date);
      if (!this.data.weeklyTasksEnabled) { this.weeklyPlans.delete(start); return; }
      const signature = this.signature();
      try {
        const file = await weeklyNote(start, { app: this.app, ...this.data });
        const entries = file ? readWeeklyEntries(await this.app.vault.read(file), this.data.weeklyTaskHeading) : [];
        if (signature !== this.signature()) return;
        this.weeklyPlans.set(start, entries.filter(entry => this.acceptsEntry(entry))); this.weeklyErrors.delete(start);
      } catch (error) {
        this.weeklyPlans.set(start, []); this.weeklyErrors.set(start, error instanceof Error ? error.message : String(error));
      }
      return;
    }
    const signature = this.signature();
    const file = await findDailyNote(date, this.context());
    const text = file ? await this.app.vault.read(file) : "";
    if (signature !== this.signature()) return;
    this.plans.set(date, readAllEntries(text, this.data.noteHeading).filter(entry => this.acceptsEntry(entry)).sort((a, b) => a.start - b.start));
  }
  async syncDay(date: string) {
    return this.enqueue(async () => {
      try { await this.readDay(date); this.host.onChange(); }
      catch (error) { this.report(error); }
    });
  }
  syncDays(dates: Iterable<string>) {
    const days = [...new Set(dates)];
    if (this.data.weeklyTasksEnabled) for (const start of new Set(days.filter(day => !isWeeklyKey(day)).map(day => weekStart(day, this.data.weekStartsOn)))) days.push(weeklyKey(start));
    return this.enqueue(async () => {
      for (const day of new Set(days)) {
        try { await this.readDay(day); } catch (error) { this.report(error); }
      }
      this.host.onChange();
    });
  }
  async syncAll() { await this.syncDays([...this.plans.keys(), ...[...this.weeklyPlans.keys()].map(weeklyKey)]); }
  private async destination(date: string, signature: string): Promise<TFile | null> {
    if (isWeeklyKey(date)) {
      const start = endpointDate(date), context = { app: this.app, ...this.data };
      let file = await weeklyNote(start, context);
      if (!file) {
        if (!await confirmDailyNoteCreation(this.app, start, this.data.weeklyNoteSource === "journals" ? this.data.weeklyJournalName : undefined, "weekly")) return null;
        if (signature !== this.signature()) throw new Error("Note settings changed. Please retry.");
        file = await weeklyNote(start, context, true);
      }
      if (signature !== this.signature()) throw new Error("Note settings changed. Please retry.");
      if (!file) throw new Error("Could not create the weekly note. Task unchanged.");
      return file;
    }
    const context = this.context();
    let file = await findDailyNote(date, context);
    if (!file) {
      if (!(await confirmDailyNoteCreation(this.app, date, context.noteSource === "journals" ? context.journalName : undefined))) return null;
      if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
      file = await findDailyNote(date, context) ?? await createNoteFor(date, context, true);
      if (!file) throw new Error("Could not create the Daily Note. The task was not changed.");
    }
    if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
    return file;
  }
  private async mutate(from: string | null, to: string, original: NoteEntry | undefined, change: Activity | null, child?: { line: number; done: boolean }, allowAnyDate = false, nested?: string): Promise<boolean> {
    const signature = this.signature();
    return this.enqueue(async () => {
      const writes: { file: TFile; before: string; after: string }[] = [];
      try {
        const guard = () => { if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry."); };
        guard();
        if (original && !this.acceptsEntry(original)) throw new Error("Timed task format changed. Refresh before editing.");
        const { clockFormat, timedTaskFormat } = this.data;
        const asEvent = change?.plainBullet ?? original?.plainBullet;
        const format = timedTaskFormat === "mixed"
          ? asEvent ? "bullet" : "checkbox"
          : timedTaskFormat;
        if (change?.done && !change.allDay && format === "bullet") {
          throw new Error("Uncheck the task before scheduling it as a plain bullet.");
        }
        if (from && !original) throw new Error("The task changed. Refresh before editing it.");
        if (change && (!change.name.trim() || !validActivityInput(endpointDate(to), change.allDay ? 0 : change.start, change.allDay ? 10 : change.duration))) throw new Error("Choose a name and valid time within one day (at least 10 minutes).");
        if (from && !allowAnyDate && !weekDays(from, this.data.weekStartsOn).includes(to)) throw new Error("Choose a day within the selected week.");
        const sourceFile = from ? isWeeklyKey(from) ? await weeklyNote(endpointDate(from), { app: this.app, ...this.data }) : await findDailyNote(from, this.context()) : null;
        if (from && !sourceFile) throw new Error("The source note is missing. The task was not changed.");
        const targetFile = change ? (from === to ? sourceFile : await this.destination(to, signature)) : sourceFile;
        if (!targetFile) return false;
        guard();
        if (from !== to && sourceFile?.path === targetFile.path) throw new Error("Weekly and daily notes must be separate files.");
        const weekly = isWeeklyKey(to);
        const heading = weekly ? this.data.weeklyTaskHeading : this.data.noteHeading;
        const headingFormat = weekly
          ? { level: this.data.weeklyHeadingLevel, separator: this.data.weeklyHeadingSeparator }
          : { level: this.data.dailyHeadingLevel, separator: this.data.dailyHeadingSeparator };
        const sourceHeading = from && isWeeklyKey(from) ? this.data.weeklyTaskHeading : this.data.noteHeading;
        const sourceText = sourceFile ? await this.app.vault.read(sourceFile) : "";
        const entry = original ? (from && isWeeklyKey(from) ? locateWeeklyEntry : locateEntry)(sourceText, sourceHeading, original) : undefined;
        const targetText = sourceFile?.path === targetFile.path ? sourceText : await this.app.vault.read(targetFile);
        guard();
        const scheduling = change && !change.allDay && (!entry || from !== to || entry.allDay || change.start !== entry.start || change.duration !== entry.duration);
        if (scheduling && change) {
          const conflict = findOverlap(readEntries(targetText, heading), change.start, change.duration, from === to ? entry?.id : undefined);
          if (conflict && !this.acceptsEntry(conflict)) {
            throw new Error("That time is occupied by an entry hidden by your timed task format. Check the daily note.");
          }
          if (conflict) throw new Error("That time is occupied. Choose another time.");
        }
        const raw = !change ? null
          : entry && child ? toggleChild(entry.raw, child.line, child.done)
          : entry ? editedLines(entry, change, clockFormat, format)
          : change.allDay ? [`- [${change.done ? "x" : " "}] ${change.name.replace(/\s+/g, " ").trim()}`]
          : [serializeNoteBlock(change, clockFormat, format)];
        if (raw && nested !== undefined) raw.splice(1, raw.length - 1, ...nestedLines(nested));
        const write = async (file: TFile, before: string, after: string) => {
          guard();
          if (before === after) return;
          await this.app.vault.process(file, (latest) => {
            guard();
            if (latest !== before) throw new Error("The note changed while saving. Please retry.");
            return after;
          });
          writes.push({ file, before, after });
        };
        if (from === to && entry) {
          const section = sectionLines(splitEol(sourceText).lines, heading);
          const relocate = entry.allDay && change && !change.allDay
            && (!section || entry.line <= section.start || entry.line >= section.end);
          const after = relocate
            ? appendEntry(replaceEntry(sourceText, entry, null), heading, raw!, headingFormat)
            : replaceEntry(sourceText, entry, raw);
          await write(targetFile, sourceText, after);
        } else {
          // Destination first: if its write fails the original task remains untouched.
          await write(targetFile, targetText, appendEntry(targetText, heading, raw!, headingFormat));
          if (entry && sourceFile) await write(sourceFile, sourceText, replaceEntry(sourceText, entry, null));
        }
        guard();
        if (from) await this.readDay(from);
        if (from !== to) await this.readDay(to);
        this.host.onChange();
        return true;
      } catch (error) {
        for (const write of writes.reverse()) {
          try {
            await this.app.vault.process(write.file, (latest) => {
              if (latest !== write.after) throw new Error("A note changed after saving; automatic rollback was stopped. Review both notes for duplicate entries.");
              return write.before;
            });
          } catch (rollbackError) { this.report(rollbackError); }
        }
        if (!(error && typeof error === "object" && "code" in error && error.code === "aborted")) this.report(error);
        for (const day of new Set([from, to])) if (day) { try { await this.readDay(day); } catch { /* keep last view on read failure */ } }
        this.host.onChange();
        return false;
      }
    });
  }
  async addActivity(date: string, input: Omit<Activity, "id">, nested?: string): Promise<boolean> {
    return this.mutate(null, date, undefined, { ...input, id: "" }, undefined, false, nested);
  }
  async saveActivityEdit(from: string, to: string, activity: Activity, nested?: string): Promise<boolean> {
    return this.mutate(from, to, this.plans.get(from)?.find((a) => a.id === activity.id), activity, undefined, true, nested);
  }
  async deleteActivity(date: string, id: string): Promise<boolean> {
    return this.mutate(date, date, this.plans.get(date)?.find((a) => a.id === id), null);
  }
  async markBlockDone(date: string, id: string, done = true): Promise<boolean> {
    const a = this.plans.get(date)?.find((entry) => entry.id === id);
    return a && !a.plainBullet ? this.mutate(date, date, a, { ...a, done }) : false;
  }
  async markChildDone(date: string, id: string, line: number, done: boolean): Promise<boolean> {
    const entry = this.plans.get(date)?.find((item) => item.id === id);
    return entry ? this.mutate(date, date, entry, entry, { line, done }) : false;
  }
  async moveTaskToDate(from: string, id: string, to: string): Promise<boolean> {
    const entry = this.plans.get(from)?.find(item => item.id === id);
    if (!entry) { new Notice("This task changed. Refresh before moving it."); return false; }
    if (from === to) return true;
    return this.mutate(from, to, entry, { ...entry }, undefined, true);
  }
  async addWeeklyTask(start: string, name: string, nested?: string): Promise<boolean> {
    if (!this.data.weeklyTasksEnabled) return false;
    return this.mutate(null, weeklyKey(start), undefined, { id: "", name, allDay: true, start: 0, duration: 0 }, undefined, true, nested);
  }
  async saveWeeklyTask(start: string, task: Activity, nested?: string): Promise<boolean> {
    if (!this.data.weeklyTasksEnabled) return false;
    return this.mutate(weeklyKey(start), weeklyKey(start), this.weeklyPlans.get(start)?.find(entry => entry.id === task.id), task, undefined, true, nested);
  }
  async deleteWeeklyTask(start: string, id: string): Promise<boolean> {
    if (!this.data.weeklyTasksEnabled) return false;
    return this.mutate(weeklyKey(start), weeklyKey(start), this.weeklyPlans.get(start)?.find(entry => entry.id === id), null, undefined, true);
  }
  async transferWeekly(start: string, fromWeekly: boolean, id: string, day: string, time?: { start: number; duration: number }): Promise<boolean> {
    if (!this.data.weeklyTasksEnabled) return false;
    if (!weekDays(start, this.data.weekStartsOn).includes(day)) { new Notice("Choose a day in this weekly plan."); return false; }
    const entry = (fromWeekly ? this.weeklyPlans.get(start) : this.plans.get(day))?.find(item => item.id === id);
    if (!entry) { new Notice("The task changed. Refresh before moving it."); return false; }
    const change = { ...entry, allDay: !time, start: time?.start ?? 0, duration: time?.duration ?? 0 };
    return this.mutate(fromWeekly ? weeklyKey(start) : day, fromWeekly ? day : weeklyKey(start), entry, change, undefined, true);
  }
  async markWeeklyDone(start: string, id: string, done: boolean, childLine?: number) {
    if (!this.data.weeklyTasksEnabled) return false;
    const entry = this.weeklyPlans.get(start)?.find(item => item.id === id);
    return entry ? this.mutate(weeklyKey(start), weeklyKey(start), entry, childLine === undefined ? { ...entry, done } : entry,
      childLine === undefined ? undefined : { line: childLine, done }, true) : false;
  }
  async moveAllDay(from: string, id: string, to: string, start?: number, duration = 30): Promise<boolean> {
    if (isWeeklyKey(from)) return this.transferWeekly(endpointDate(from), true, id, to, start === undefined ? undefined : { start, duration });
    if (isWeeklyKey(to)) return this.transferWeekly(endpointDate(to), false, id, from);
    const entry = this.plans.get(from)?.find((item) => item.id === id && item.allDay);
    if (!entry) { new Notice("This all-day task changed. Refresh before moving it."); return false; }
    return this.mutate(from, to, entry, { ...entry, allDay: start === undefined, start: start ?? 0, duration: start === undefined ? 0 : duration });
  }
  async moveTimedToAllDay(from: string, id: string, to: string, allowAnyDate = false): Promise<boolean> {
    if (isWeeklyKey(to)) return this.transferWeekly(endpointDate(to), false, id, from);
    const entry = this.plans.get(from)?.find((item) => item.id === id && !item.allDay);
    if (!entry) { new Notice("This timed task changed. Refresh before moving it."); return false; }
    return this.mutate(from, to, entry, { ...entry, allDay: true, start: 0, duration: 0 }, undefined, allowAnyDate);
  }
  async moveActivity(date: string, id: string, start: number, duration: number): Promise<boolean> {
    return this.moveActivityToDay(date, id, date, start, duration);
  }
  async moveActivityToDay(from: string, id: string, to: string, start: number, duration: number): Promise<boolean> {
    const a = this.plans.get(from)?.find((entry) => entry.id === id);
    return a ? this.mutate(from, to, a, { ...a, start, duration }) : false;
  }
  private context() { return { app: this.app, noteSource: this.data.noteSource, journalName: this.data.journalName }; }
  private report(error: unknown) {
    new Notice(`TaskTime: ${error instanceof Error ? error.message : String(error)}`, 10000);
  }
}
