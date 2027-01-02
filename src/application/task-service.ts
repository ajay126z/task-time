import { applyCategoryUpdates, planCategoryUpdates, type CategoryWrite } from "./category-update";
import { moveBetweenNotes } from "./note-move";
import { ScheduleUndo, type NoteWrite } from "./schedule-undo";
import { duplicatePreset } from "../domain/duplicate";
import type { App, TFile } from "obsidian";
import { Notice } from "obsidian";
import type { Activity, TaskTimeData } from "../core/types";
import { firstOccurrence } from "../domain/recurrence";
import { scheduledStop, timerTarget, type Recording } from "../domain/activity-timer";
import { validActivityInput } from "../domain/activity-input";
import { dateKey, findOverlap } from "../domain/plan";
import { endpointDate, isWeeklyKey, weekDays, weeklyKey, weekStart } from "../domain/weekly";
import { createNoteFor, findDailyNote } from "../integrations/daily";
import { journalPeriod } from "../integrations/journals";
import { weeklyNote } from "../integrations/weekly-notes";
import { editorIndent } from "../integrations/indentation";
import { nestedDraft, nestedLines, toggleChild } from "../notes/children";
import { sectionLines, serializeNoteBlock, splitEol } from "../notes/note";
import type { NoteEntry } from "../notes/note-store";
import { appendEntry, editedLines, locateEntry, readAllEntries, replaceEntry } from "../notes/note-store";
import { locateWeeklyEntry, readWeeklyEntries } from "../notes/weekly-store";
import { activeSegment, history, splitSeries, type SeriesEdit, type SeriesSnapshot } from "../notes/series";
import { insertRepeatRule } from "../notes/repeat-insert";
import { seriesBlock, type Pattern } from "../notes/repeat-pattern";
import { mergeDay, RepeatPreview, ruleVersion } from "./recurrence-service";
import { parseRepeatRules } from "../notes/repeat-rules";
import { occurrenceRule, changeSchedule } from "../notes/repeat-record";
import { occurrenceKey, type OccurrenceRef } from "../notes/occurrence";
import { planRecovery, prepareCopy, ruleFile } from "./repeat-transaction";
import { confirmDailyNoteCreation } from "../ui/confirm-note";

// Entry IDs include the source line and complete nested Markdown.
function sameEntries(a?: NoteEntry[], b?: NoteEntry[]) {
  return a === b || (!!a && !!b && a.length === b.length && a.every((item, i) => item.id === b[i].id));
}

interface CopyGuard {
  existingOnly: boolean;
  current: () => boolean;
  expectedFile?: TFile;
}

export interface TaskServiceHost {
  getApp(): App;
  getData(): TaskTimeData;
  onChange(changed?: ReadonlySet<string>): void;
  onCommit?(message: string, current: (() => boolean) | undefined, completed: boolean,
    slot?: { date: string; start: number }): void;
}

/** Owns the in-memory projections and the single serialized read/write queue. */
export class TaskService {
  private sources = new Map<string, string>();
  private weeklyPlans = new Map<string, NoteEntry[]>();
  private weeklyErrors = new Map<string, string>();
  private preview = new RepeatPreview();
  private plans = new Map<string, NoteEntry[]>();
  private queue: Promise<unknown> = Promise.resolve();
  private revision = 0;
  private lastSchedule?: ScheduleUndo;
  get canUndoSchedule() { return this.lastSchedule?.signature === this.signature(); }
  undoSchedule() {
    const action = this.lastSchedule;
    return this.enqueue(async () => {
      if (!action || action !== this.lastSchedule) return false;
      this.lastSchedule = undefined;
      let restored = false;
      try {
        await action.restore(this.app.vault, () => this.signature() === action.signature);
        restored = true;
      } catch (error) { this.report(error); }
      if (this.data.repeatsEnabled) await this.refreshPreview();
      for (const date of action.dates) {
        try { await this.readDay(date); } catch (error) { this.report(error); }
      }
      this.host.onChange();
      return restored;
    });
  }
  copyActivity(from: string, id: string, to: string, start: number) {
    const task = this.getPlan(from).find(a => a.id === id);
    if (!task || !weekDays(from, this.data.weekStartsOn).includes(to)) {
      this.report("This entry or week changed. Refresh before copying.");
      return Promise.resolve(false);
    }
    const preset = duplicatePreset(task, start);
    return this.addActivity(to, { name: preset.name, start, duration: task.duration, plainBullet: task.plainBullet }, preset.nested);
  }
  constructor(private host: TaskServiceHost) { }
  private get app() { return this.host.getApp(); }
  private get data() { return this.host.getData(); }
  private refreshPreview(strict = false) {
    return this.preview.refresh(this.app.vault, this.data, message => this.report(message), strict);
  }
  private displayDay(date: string, includeHidden = false) {
    const entries = this.plans.get(date);
    if (!entries) return [];
    const hide = !includeHidden && !this.data.showFutureRepeats && date > dateKey(new Date());
    return this.preview.display(date, entries, this.data).filter(entry => this.acceptsEntry(entry) && !(hide && entry.repeat));
  }
  // Hidden timed entries still reserve time, just as they do in the write guard.
  timerSchedule(date: string) {
    const entries = this.plans.get(date);
    return entries && this.preview.display(date, entries, this.data);
  }
  getPlan(date: string): Activity[] { return this.displayDay(date).filter(entry => !entry.allDay); }
  getAllDay(date: string): Activity[] { return this.displayDay(date).filter(entry => entry.allDay); }
  getWeeklyTasks(start: string): Activity[] { return this.data.weeklyTasksEnabled ? this.weeklyPlans.get(start) ?? [] : []; }
  getWeeklyError(start: string) { return this.weeklyErrors.get(start); }
  resetNoteCache() { this.sources.clear(); this.lastSchedule = undefined; this.preview = new RepeatPreview(); this.weeklyPlans.clear(); this.weeklyErrors.clear(); this.revision++; for (const day of this.plans.keys()) this.plans.set(day, []); this.host.onChange(); }
  private acceptsEntry(entry: Activity) {
    return entry.allDay || this.data.timedTaskFormat === "mixed" || !!entry.plainBullet === (this.data.timedTaskFormat === "bullet");
  }
  notePath(date: string) { return this.sources.get(date) ?? ""; }
  get sourceSignature() { return this.signature(); }
  private signature() { return `${this.revision}\n${this.data.repeatsEnabled}\n${this.data.repeatNotePath}\n${this.data.timedTaskFormat}\n${this.data.noteSource}\n${this.data.journalName}\n${this.data.noteHeading}\n${this.data.weeklyTasksEnabled}\n${this.data.weeklyJournalName}\n${this.data.weeklyTaskHeading}\n${this.data.weekStartsOn}`; }
  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const next = this.queue.then(work);
    this.queue = next.catch(() => { });
    return next;
  }
  planCategoryUpdates(rules: TaskTimeData["activityColors"]) {
    const signature = this.signature();
    return this.enqueue(async () => ({ signature, writes: await planCategoryUpdates(this.app, this.data, rules) }));
  }
  applyCategoryUpdates(plan: { signature: string; writes: CategoryWrite[] }, rules: TaskTimeData["activityColors"]) {
    return this.enqueue(async () => {
      this.lastSchedule = undefined;
      await applyCategoryUpdates(this.app.vault, plan.writes, () => this.signature() === plan.signature &&
        this.data.activityColors === rules);
    });
  }
  // Isolate overnight ranges from editable plans and the planner's repeat cache.
  notificationEntries(days: string[]) {
    const signature = this.signature();
    return this.enqueue(async () => {
      const preview = new RepeatPreview();
      await preview.refresh(this.app.vault, this.data, () => {});
      const results = [];
      for (const day of days) {
        const file = await findDailyNote(day, this.context());
        const text = file ? await this.app.vault.cachedRead(file) : "";
        const entries = readAllEntries(text, this.data.noteHeading, "notifications");
        const plan = preview.display(day, entries, this.data);
        for (const task of plan) {
          if (!task.allDay && this.acceptsEntry(task)) results.push({ day, task, file });
        }
      }
      return signature === this.signature() ? results : [];
    });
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
        this.sources.set(date, file?.path ?? "");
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
    this.sources.set(date, file?.path ?? "");
    const entries = readAllEntries(text, this.data.noteHeading).sort((a, b) => a.start - b.start);
    if (sameEntries(this.plans.get(date), entries)) return;
    this.preview.invalidate(date);
    this.plans.set(date, entries);
  }
  syncDay(date: string) { return this.syncBatch([date]); }

  // Resolve paths inside the queue so edits during a first read cannot be missed.
  syncModified(paths: ReadonlySet<string>) {
    return this.syncBatch([], paths);
  }
  syncDays(dates: Iterable<string>) {
    const days = [...new Set(dates)];
    if (this.data.weeklyTasksEnabled) for (const start of new Set(days.filter(day => !isWeeklyKey(day)).map(day => weekStart(day, this.data.weekStartsOn)))) days.push(weeklyKey(start));
    return this.syncBatch([...new Set(days)]);
  }

  syncInsightDays(dates: Iterable<string>, isCurrent: () => boolean) {
    return this.syncBatch([...dates], undefined, isCurrent);
  }

  async syncTimerDay(day: string) {
    const signature = this.signature();
    await this.syncBatch([day], undefined, undefined, true);
    if (signature !== this.signature()) throw new Error("Note settings changed. Review the timer.");
  }

  private syncBatch(days: string[], paths?: ReadonlySet<string>, insightActive?: () => boolean, strict = false) {
    return this.enqueue(async () => {
      if (insightActive && !insightActive()) return;
      if (paths) {
        const affected = new Set<string>();
        for (const [day, path] of this.sources) if (paths.has(path)) affected.add(day);
        if (this.sources.size && this.data.noteSource === "journals") {
          for (const path of paths) {
            const file = this.app.vault.getFileByPath(path);
            if (!file) continue;
            try {
              const period = await journalPeriod(this.app, file);
              if (!period) continue;
              if (period.journal === this.data.journalName && this.plans.has(period.date)) affected.add(period.date);
              if (this.data.weeklyTasksEnabled && period.journal === this.data.weeklyJournalName && this.weeklyPlans.has(period.date)) affected.add(weeklyKey(period.date));
            } catch {
              // If the provider cannot classify the edit, recheck cached periods via normal guarded reads.
              for (const day of this.sources.keys()) affected.add(day);
              break;
            }
          }
        }
        days.push(...affected);
        if (!days.length && !paths.has(this.data.repeatNotePath)) return;
      }
      const rulesChanged = await this.refreshPreview(strict);
      const changed = new Set<string>();
      let failed = false;
      for (const day of days) {
        if (insightActive && !insightActive()) break;
        const weekly = isWeeklyKey(day), key = endpointDate(day);
        const plans = weekly ? this.weeklyPlans : this.plans;
        const before = plans.get(key), errorBefore = this.weeklyErrors.get(key);
        try {
          await this.readDay(day);
          const after = plans.get(key);
          const emptyFirstRead = !before && !after?.length && (weekly || !this.data.repeatsEnabled);
          if ((!emptyFirstRead && !sameEntries(before, after)) || (weekly && errorBefore !== this.weeklyErrors.get(key))) changed.add(day);
        } catch (error) {
          if (strict) throw error;
          if (insightActive) { failed = true; break; }
          this.report(error);
        }
      }
      if (rulesChanged) this.host.onChange();
      else if (changed.size) this.host.onChange(changed);
      if (failed) throw new Error("Could not read all comparison notes.");
    });
  }
  async syncAll() { await this.syncDays([...this.plans.keys(), ...[...this.weeklyPlans.keys()].map(weeklyKey)]); }
  private async destination(date: string, signature: string, automatic?: CopyGuard): Promise<TFile | null> {
    if (isWeeklyKey(date)) {
      const start = endpointDate(date), context = { app: this.app, ...this.data };
      let file = await weeklyNote(start, context);
      if (!file) {
        if (!await confirmDailyNoteCreation(this.app, start, context.noteSource === "journals" ? context.weeklyJournalName : undefined, "weekly")) return null;
        if (signature !== this.signature()) throw new Error("Note settings changed. Please retry.");
        file = await weeklyNote(start, context, true);
      }
      if (signature !== this.signature()) throw new Error("Note settings changed. Please retry.");
      if (!file) throw new Error("Could not create the weekly note. Task unchanged.");
      return file;
    }
    const context = this.context();
    let file = await findDailyNote(date, context);
    if (automatic?.expectedFile && file !== automatic.expectedFile) return null;
    if (!file) {
      if (automatic && (automatic.existingOnly || !automatic.current())) return null;
      if (!(await confirmDailyNoteCreation(this.app, date, context.noteSource === "journals" ? context.journalName : undefined))) return null;
      if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
      if (automatic && !automatic.current()) return null;
      file = await findDailyNote(date, context) ?? await createNoteFor(date, context, true);
      if (!file) throw new Error("Could not create the Daily Note. The task was not changed.");
    }
    if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
    return file;
  }
  async generateDay(day: string, existingOnly: boolean, active: () => boolean, expectedFile?: TFile,
    review?: (ready: Activity[], conflicts: Activity[]) => Promise<boolean>) {
    const signature = this.signature();
    const current = () => active() && signature === this.signature();
    if (!current()) return;
    if (existingOnly) {
      const file = await findDailyNote(day, this.context());
      if (!file || (expectedFile && file !== expectedFile)) {
        if (review) throw new Error("Open the configured Daily Note for this date.");
        return;
      }
    }
    // A batch needs fresh inputs. A failed read must never fall back to the last calendar render.
    const planned = await this.enqueue(async () => {
      if (!current()) return;
      const snapshot = await this.seriesSnapshot();
      if (snapshot.rules.some(rule => rule.pending)) {
        if (review) throw new Error("Review recovery before adding repeats.");
        return;
      }
      if (!current()) return;
      await this.readDay(day);
      if (!current()) return;
      this.preview.replace(snapshot.path, snapshot.rules);
      this.host.onChange();
      return this.displayDay(day, true).filter(item => item.repeat);
    });
    if (!planned || !current()) return;
    const due = planned.filter(item => !item.repeat?.conflict);
    if (review && !await review(due, planned.filter(item => item.repeat?.conflict))) return;
    let saved = 0;
    for (const item of due) {
      if (!current()) break;
      if (!await this.mutate(day, day, undefined, item, undefined, true, undefined,
        { automatic: { existingOnly, current, expectedFile } })) break;
      saved++;
    }
    return { saved, total: due.length };
  }

  /** Internal storage primitive for a single explicitly supplied occurrence. No expansion. */
  saveRepeatCopy(link: OccurrenceRef, day: string, input: Omit<Activity, "id">, nested?: string) {
    return this.mutate(null, day, undefined, { ...input, id: "" }, undefined, true, nested, { occurrence: link });
  }

  recoverRepeat(confirm: (message: string) => Promise<boolean>) {
    const signature = this.signature();
    return this.enqueue(async () => {
      const guard = () => {
        if (signature !== this.signature()) throw new Error("Note settings changed. Run recovery again.");
      };
      guard();
      const vault = this.app.vault;
      const file = ruleFile(vault, this.data);
      const inspect = () => planRecovery(vault, this.data, day => findDailyNote(day, this.context()));
      const plan = await inspect();
      guard();
      if (!plan) return "No pending repeat operation.";
      if (!await confirm(plan.summary)) return "Recovery canceled.";
      guard();
      const fresh = await inspect();
      if (!fresh || fresh.before !== plan.before || fresh.after !== plan.after || fresh.notePath !== plan.notePath ||
          fresh.noteText !== plan.noteText) {
        throw new Error("A note changed. Review recovery again.");
      }
      await vault.process(file, latest => {
        guard();
        if (latest !== plan.before) throw new Error("Rules changed during recovery.");
        return plan.after;
      });
      await this.refreshPreview();
      this.host.onChange();
      return "Repeat record recovered. Run Check to verify remaining entries.";
    });
  }

  async seriesSnapshot(): Promise<SeriesSnapshot> {
    const file = ruleFile(this.app.vault, this.data);
    const text = await this.app.vault.read(file);
    return { text, path: file.path, rules: parseRepeatRules(text) };
  }

  private writeSeries(write: (file: TFile) => Promise<void>) {
    return this.enqueue(async () => {
      try {
        await write(ruleFile(this.app.vault, this.data));
        await this.refreshPreview();
        this.host.onChange();
        return true;
      } catch (error) { this.report(error); return false; }
    });
  }

  private updateSeries(snapshot: SeriesSnapshot, transform: () => Promise<string>) {
    const signature = this.signature();
    return this.writeSeries(async file => {
      const after = await transform();
      parseRepeatRules(after);
      await this.app.vault.process(file, latest => {
        if (signature !== this.signature() || file.path !== snapshot.path || latest !== snapshot.text) {
          throw new Error("Repeat rules changed. Reopen Manage repeats to review the latest version.");
        }
        return after;
      });
    });
  }

  appendRepeatRule({ path }: Pick<SeriesSnapshot, "path">, link: OccurrenceRef, pattern: Pattern, item: Omit<Activity, "id">, nested: string) {
    return this.writeSeries(async file => {
      const parent = item.allDay ? "- [ ] " + item.name : serializeNoteBlock(item, "24h", item.plainBullet ? "bullet" : "checkbox");
      const { block, rule } = seriesBlock(pattern, link, [parent, ...nestedLines(nested, [], editorIndent(this.app.vault).unit)]);
      const vault = this.app.vault;
      await vault.process(file, text => {
        if (file.path !== path || ruleFile(vault, this.data).path !== path) {
          throw new Error("The selected rules note changed. Reopen Create repeat rule.");
        }
        return insertRepeatRule(text, block, rule, this.data);
      });
    });
  }

  reviseSeries(edit: SeriesEdit, start: string, pattern: Pattern, task: Activity, nested?: string) {
    return this.updateSeries(edit.snapshot, async () => splitSeries(edit, start, pattern, task, this.data, nested, editorIndent(this.app.vault).unit));
  }

  manageDate(edit: SeriesEdit, action: "skip" | "undo" | "stop") {
    const { snapshot, rule, date } = edit;
    return this.updateSeries(snapshot, async () => {
      const active = activeSegment(snapshot.rules, rule, date);
      if (!active || (action === "stop" && rule.stop) || (action !== "undo" && active !== rule)) throw new Error("This date is outside the active schedule.");
      const chain = history(snapshot.rules, active);
      if (chain.some(r => r.pending)) throw new Error("Review recovery first.");
      return changeSchedule(snapshot.text, { id: rule.id, date }, action);
    });
  }

  startSeries(date: string, item: Activity, pattern: Pattern, nested?: string) {
    const original = this.plans.get(date)?.find(entry => entry.id === item.id);
    if (item.repeat || (item.id && !original)) {
      this.report("This entry changed or already belongs to a series. Refresh before editing.");
      return Promise.resolve(false);
    }
    const link = { id: crypto.randomUUID(), date };
    return this.mutate(original ? date : null, date, original, item, undefined, true, nested, { occurrence: link, pattern });
  }

  updateSchedule(item: Activity, action: "skip" | "undo" | "stop") {
    const signature = this.signature();
    return this.enqueue(async () => {
      try {
        const info = item.repeat, link = info?.occurrence;
        if (!info || !link) throw new Error("Choose a planned occurrence.");
        const vault = this.app.vault, file = ruleFile(vault, this.data);
        const before = await vault.read(file);
        if (ruleVersion(occurrenceRule(before, link), this.data.repeatNotePath) !== info.version) throw new Error("The series changed. Refresh and retry.");
        const after = changeSchedule(before, link, action);
        await vault.process(file, latest => {
          if (signature !== this.signature() || latest !== before) throw new Error("Repeat settings or rules changed. Please retry.");
          return after;
        });
        await this.refreshPreview();
        this.host.onChange();
        return true;
      } catch (error) { this.report(error); return false; }
    });
  }

  private async mutate(from: string | null, to: string, original: NoteEntry | undefined, change: Activity | null, child?: { line: number; done: boolean }, allowAnyDate = false, nested?: string,
    options: { occurrence?: OccurrenceRef; pattern?: Pattern; automatic?: CopyGuard; timer?: { recording: Recording; auto: boolean } } = {}): Promise<boolean> {
    const { pattern, automatic, timer } = options;
    let occurrence = options.occurrence;
    const signature = this.signature();
    return this.enqueue(async () => {
      let uncertainWrite = false;
      const writes: NoteWrite[] = [];
      try {
        const guard = () => { if ((automatic && !automatic.current()) || signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry."); };
        guard();
        const preview = change?.repeat;
        let expectedRules: string | undefined;
        if (preview && change) {
          const ref = preview.occurrence;
          if (!ref || ref.date !== from || change.id !== "repeat:" + occurrenceKey(ref) || original ||
            !this.displayDay(ref.date, !!automatic).some(a => a.id === change.id && a.repeat?.version === preview.version)) {
            throw new Error("This occurrence changed. Refresh the calendar.");
          }
          if (!allowAnyDate && !weekDays(ref.date, this.data.weekStartsOn).includes(to)) throw new Error("Choose a date in this week.");
          occurrence = ref;
          from = null; // Only the destination has a physical entry.
          nested ??= preview.nested;
          if (child) nested = nestedDraft(toggleChild(["", ...nestedLines(nested ?? "")], child.line, child.done));
        }
        if (pattern && occurrence) {
          expectedRules = await this.app.vault.read(ruleFile(this.app.vault, this.data));
          guard();
          if (parseRepeatRules(expectedRules).some(rule => rule.pending?.creating)) {
            throw new Error("Review recovery in TaskTime settings before creating another series.");
          }
          const { rule } = seriesBlock(pattern, occurrence, ["- [ ] Preview"]);
          if (!original) to = firstOccurrence(rule);
          if (change?.name.includes("🔁")) throw new Error("Remove the Tasks recurrence marker first.");
        }
        if (occurrence && isWeeklyKey(to)) throw new Error("Choose a Daily Note for this copy.");
        if (occurrence && !pattern) {
          // Validate before prompting for a missing note, including on a retry to a different day.
          const rules = ruleFile(this.app.vault, this.data);
          expectedRules = await this.app.vault.read(rules);
          guard();
          const rule = occurrenceRule(expectedRules, occurrence);
          if (preview && ruleVersion(rule, this.data.repeatNotePath) !== preview.version) throw new Error("The series changed. Refresh and retry.");
          const { date } = occurrence;
          if (rule.pending || rule.generated.has(date) || rule.inherited?.has(date) || rule.skipped.has(date) ||
              (rule.stop && date >= rule.stop)) throw new Error("Occurrence unavailable. Refresh the calendar.");
        }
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
        const scheduling = change && !change.allDay && !isWeeklyKey(to) && (!original || from !== to ||
          original.allDay || change.start !== original.start || change.duration !== original.duration);
        const checkPreview = async (entries: NoteEntry[]) => {
          if ((!scheduling && !timer) || !change || !this.data.repeatsEnabled || !this.data.repeatNotePath) return entries;
          const rules = parseRepeatRules(await this.app.vault.read(ruleFile(this.app.vault, this.data)));
          guard();
          const plan = mergeDay(to, entries, rules);
          const projected = plan.filter(item => item.repeat && !item.allDay);
          if (findOverlap(projected, change.start, change.duration, occurrence && "repeat:" + occurrenceKey(occurrence))) {
            throw new Error("A repeating entry occupies that time. Choose another time.");
          }
          return plan;
        };
        // Check an unvisited destination before offering to create its note.
        if (scheduling && from !== to && this.data.repeatsEnabled && this.data.repeatNotePath) {
          const existing = await findDailyNote(to, this.context());
          if (!existing) await checkPreview([]);
          guard();
        }
        const targetFile = change ? (from === to ? sourceFile : await this.destination(to, signature, automatic)) : sourceFile;
        if (!targetFile) { this.host.onChange(); return false; }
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
        if ((scheduling || timer) && change) {
          const entries = readAllEntries(targetText, heading);
          const plan = await checkPreview(entries);
          // The note may have changed during the sync claim or a creation prompt.
          // The exact-text write guard below binds this check to the saved revision.
          if (timer) {
            const r = timer.recording;
            if (timer.auto && scheduledStop(r, plan) !== r.stopped) {
              throw new Error("The next activity changed. Review the recording.");
            }
            timerTarget(r, this.data, plan, change.start, change.duration);
          }
          const conflict = findOverlap(entries.filter(item => !item.allDay), change.start, change.duration, from === to ? entry?.id : undefined);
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
        if (raw && nested !== undefined) raw.splice(1, raw.length - 1, ...nestedLines(nested, raw, editorIndent(this.app.vault).unit));
        let updated: string;
        if (from === to && entry) {
          const section = sectionLines(splitEol(sourceText).lines, heading);
          const relocate = entry.allDay && change && !change.allDay
            && (!section || entry.line <= section.start || entry.line >= section.end);
          updated = relocate
            ? appendEntry(replaceEntry(sourceText, entry, null), heading, raw!, headingFormat)
            : replaceEntry(sourceText, entry, raw);
        } else updated = appendEntry(targetText, heading, raw!, headingFormat);
        if (occurrence && raw && !readAllEntries(updated, heading).some(item => item.raw.join("\n") === raw.join("\n"))) {
          throw new Error("The copy would not be readable in the selected note.");
        }
        const repeat = occurrence && raw && expectedRules !== undefined
          ? await prepareCopy(this.data, ruleFile(this.app.vault, this.data), expectedRules, occurrence, to,
            targetFile, targetText, updated, pattern ? { pattern, raw } : undefined)
          : undefined;
        const write = async (file: TFile, before: string, after: string) => {
          guard();
          if (before === after) return;
          let attempted = false;
          try {
            await this.app.vault.process(file, (latest) => {
              guard();
              if (latest !== before) throw new Error("The note changed while saving. Please retry.");
              attempted = true;
              return after;
            });
          } catch (error) {
            if (repeat && attempted) {
              // A provider can fail after applying a write. Never erase its recovery record on uncertainty.
              uncertainWrite = true;
              const current = await this.app.vault.read(file);
              // A lost acknowledgement of the final ledger write is a verified commit.
              if (occurrence && file === repeat.file && after === repeat.after && current === after) {
                uncertainWrite = false;
                return;
              }
              uncertainWrite = current !== before;
            }
            throw error;
          }
          writes.push({ file, before, after });
        };
        const moving = from !== to && !!entry && !!sourceFile;
        if (moving) {
          const destination = { file: targetFile, before: targetText, after: updated };
          const source = { file: sourceFile, before: sourceText, after: replaceEntry(sourceText, entry, null) };
          await moveBetweenNotes(this.app.vault, destination, source, guard);
          writes.push(destination, source);
        } else {
          if (repeat) await write(repeat.file, repeat.before, repeat.pending);
          await write(targetFile, targetText, updated);
        }
        if (repeat) {
          if (occurrence && await this.app.vault.read(targetFile) !== updated) {
            uncertainWrite = true;
            throw new Error("Daily Note changed while creating a copy.");
          }
          for (const saved of writes) {
            if (await this.app.vault.read(saved.file) !== saved.after) throw new Error("A note changed while saving.");
          }
          await write(repeat.file, repeat.pending, repeat.after);
        }
        const scheduled = change && !pattern && !automatic &&
          (scheduling || !original || from !== to || !!original.allDay !== !!change.allDay);
        const undo = scheduled && writes.length ? new ScheduleUndo(writes,
          Array.from(new Set([from ?? preview?.occurrence?.date ?? to, to])), signature) : undefined;
        if (repeat || moving || timer) {
          writes.length = 0; // The transaction committed. A display refresh must never undo it.
        }
        guard();
        if (repeat) await this.refreshPreview();
        for (const day of new Set([from, to])) {
          if (!day) continue;
          try { await this.readDay(day); }
          catch (error) {
            if (!moving && !timer) throw error;
            this.report(error); // The note is committed. Do not invite a second save.
          }
        }
        if (!automatic) this.lastSchedule = undo;
        this.host.onChange();
        if (!automatic && this.host.onCommit) {
          const completion = child?.done ?? (change && !!original?.done !== !!change.done ? !!change.done : undefined);
          const kind = child ? "Subtask" : "Task";
          const message = completion !== undefined ? kind + (completion ? " completed" : " reopened")
            : !undo ? "" : !original ? (change?.plainBullet ? "Event added" : "Task added")
            : from !== to ? "Activity moved" : change?.allDay ? "Moved to all-day" : "Schedule updated";
          // Feedback is optional. A notification failure cannot roll back committed Markdown.
          try {
            this.host.onCommit(message, undo ? () => this.lastSchedule === undo && this.canUndoSchedule : undefined,
              completion === true, undo && scheduling && change ? { date: to, start: change.start } : undefined);
          }
          catch (error) { console.error("TaskTime feedback failed", error); }
        }
        return true;
      } catch (error) {
        if (uncertainWrite) this.report(new Error("Write outcome uncertain. Check repeat rules before retrying."));
        for (const write of uncertainWrite ? [] : writes.reverse()) {
          try {
            await this.app.vault.process(write.file, (latest) => {
              if (latest !== write.after) throw new Error("A note changed after saving; automatic rollback was stopped. Review both notes for duplicate entries.");
              return write.before;
            });
          } catch (rollbackError) {
            this.report(rollbackError);
            // Keep the original or destination copy and the pending record if rollback cannot finish.
            break;
          }
        }
        if (!(error && typeof error === "object" && "code" in error && error.code === "aborted")) this.report(error);
        if (this.data.repeatsEnabled) await this.refreshPreview();
        for (const day of new Set([from, to])) if (day) { try { await this.readDay(day); } catch { /* keep last view on read failure */ } }
        this.host.onChange();
        return false;
      }
    });
  }
  saveRecording(recording: Recording, start: number, duration: number, auto: boolean) {
    const { day, name, event } = recording;
    const target = timerTarget(recording, this.data, this.getPlan(day), start, duration);
    const original = target && this.plans.get(day)?.find(entry => entry.id === target.id);
    const activity = { ...(target ?? { id: "", name, plainBullet: event }), start, duration };
    return this.mutate(target ? day : null, day, original, activity, undefined, false,
      undefined, { timer: { recording, auto } });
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
  private occurrence(date: string, id: string) {
    return this.displayDay(date).find(item => item.id === id && item.repeat);
  }
  async markBlockDone(date: string, id: string, done = true): Promise<boolean> {
    const planned = this.occurrence(date, id);
    if (planned && !planned.plainBullet) return this.mutate(date, date, undefined, { ...planned, done });
    const a = this.plans.get(date)?.find((entry) => entry.id === id);
    return a && !a.plainBullet ? this.mutate(date, date, a, { ...a, done }) : false;
  }
  async markChildDone(date: string, id: string, line: number, done: boolean): Promise<boolean> {
    const planned = this.occurrence(date, id);
    if (planned) return this.mutate(date, date, undefined, planned, { line, done });
    const entry = this.plans.get(date)?.find((item) => item.id === id);
    return entry ? this.mutate(date, date, entry, entry, { line, done }) : false;
  }
  async moveTaskToDate(from: string, id: string, to: string): Promise<boolean> {
    if (isWeeklyKey(from) && this.data.cycleEnabled && this.data.weeklyTasksEnabled) {
      const task = this.weeklyPlans.get(endpointDate(from))?.find(entry => entry.id === id);
      if (!task) { new Notice("This weekly task changed. Refresh before moving it."); return false; }
      return this.mutate(from, to, task, { ...task, allDay: true, start: 0, duration: 0 }, undefined, true);
    }
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, undefined, planned, undefined, true);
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
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, undefined, { ...planned, allDay: start === undefined, start: start ?? 0, duration: start === undefined ? 0 : duration });
    if (isWeeklyKey(from)) return this.transferWeekly(endpointDate(from), true, id, to, start === undefined ? undefined : { start, duration });
    if (isWeeklyKey(to)) return this.transferWeekly(endpointDate(to), false, id, from);
    const entry = this.plans.get(from)?.find((item) => item.id === id && item.allDay);
    if (!entry) { new Notice("This all-day task changed. Refresh before moving it."); return false; }
    return this.mutate(from, to, entry, { ...entry, allDay: start === undefined, start: start ?? 0, duration: start === undefined ? 0 : duration });
  }
  async moveTimedToAllDay(from: string, id: string, to: string, allowAnyDate = false): Promise<boolean> {
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, undefined, { ...planned, allDay: true, start: 0, duration: 0 }, undefined, allowAnyDate);
    if (isWeeklyKey(to)) return this.transferWeekly(endpointDate(to), false, id, from);
    const entry = this.plans.get(from)?.find((item) => item.id === id && !item.allDay);
    if (!entry) { new Notice("This timed task changed. Refresh before moving it."); return false; }
    return this.mutate(from, to, entry, { ...entry, allDay: true, start: 0, duration: 0 }, undefined, allowAnyDate);
  }
  async moveActivity(date: string, id: string, start: number, duration: number): Promise<boolean> {
    return this.moveActivityToDay(date, id, date, start, duration);
  }
  async moveActivityToDay(from: string, id: string, to: string, start: number, duration: number): Promise<boolean> {
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, undefined, { ...planned, start, duration });
    const a = this.plans.get(from)?.find((entry) => entry.id === id);
    return a ? this.mutate(from, to, a, { ...a, start, duration }) : false;
  }
  private context() { return { app: this.app, noteSource: this.data.noteSource, journalName: this.data.journalName }; }
  private report(error: unknown) {
    new Notice(`TaskTime: ${error instanceof Error ? error.message : String(error)}`, 10000);
  }
}
