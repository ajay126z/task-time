import type { App, TFile } from "obsidian";
import { Notice } from "obsidian";
import type { Activity, TaskTimeData } from "../core/types";
import { validActivityInput } from "../domain/activity-input";
import { findOverlap } from "../domain/plan";
import { endpointDate, isWeeklyKey, weekDays, weeklyKey, weekStart } from "../domain/weekly";
import { createNoteFor, findDailyNote } from "../integrations/daily";
import { weeklyNote } from "../integrations/weekly-notes";
import { nestedDraft, nestedLines, toggleChild } from "../notes/children";
import { sectionLines, serializeNoteBlock, splitEol } from "../notes/note";
import type { NoteEntry } from "../notes/note-store";
import { appendEntry, editedLines, locateEntry, readAllEntries, replaceEntry } from "../notes/note-store";
import { locateWeeklyEntry, readWeeklyEntries } from "../notes/weekly-store";
import { activeSegment, history, splitSeries, type SeriesEdit, type SeriesSnapshot } from "../notes/series";
import { seriesBlock, type Pattern } from "../notes/repeat-pattern";
import { mergeDay, RepeatPreview, ruleVersion } from "./recurrence-service";
import { parseRepeatRules } from "../notes/repeat-rules";
import { linkedRule, changeSchedule } from "../notes/repeat-record";
import { occurrenceKey, repeatLink, withRepeatLink, type RepeatLink } from "../notes/repeat-link";
import { countCopies, planRecovery, prepareRepeat, prepareSeries, ruleFile } from "./repeat-transaction";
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
  private preview = new RepeatPreview();
  private plans = new Map<string, NoteEntry[]>();
  private queue: Promise<unknown> = Promise.resolve();
  private revision = 0;
  constructor(private host: TaskServiceHost) { }
  private get app() { return this.host.getApp(); }
  private get data() { return this.host.getData(); }
  private refreshPreview() {
    return this.preview.refresh(this.app.vault, this.data, message => this.report(message));
  }
  private displayDay(date: string) {
    const entries = this.plans.get(date);
    return entries ? this.preview.display(date, entries, this.data).filter(entry => this.acceptsEntry(entry)) : [];
  }
  getPlan(date: string): Activity[] { return this.displayDay(date).filter(entry => !entry.allDay); }
  getAllDay(date: string): Activity[] { return this.displayDay(date).filter(entry => entry.allDay); }
  getWeeklyTasks(start: string): Activity[] { return this.data.weeklyTasksEnabled ? this.weeklyPlans.get(start) ?? [] : []; }
  getWeeklyError(start: string) { return this.weeklyErrors.get(start); }
  resetNoteCache() { this.preview = new RepeatPreview(); this.weeklyPlans.clear(); this.weeklyErrors.clear(); this.revision++; for (const day of this.plans.keys()) this.plans.set(day, []); this.host.onChange(); }
  private acceptsEntry(entry: Activity) {
    return entry.allDay || this.data.timedTaskFormat === "mixed" || !!entry.plainBullet === (this.data.timedTaskFormat === "bullet");
  }
  private signature() { return `${this.revision}\n${this.data.repeatsEnabled}\n${this.data.repeatNotePath}\n${this.data.timedTaskFormat}\n${this.data.noteSource}\n${this.data.journalName}\n${this.data.noteHeading}\n${this.data.weeklyTasksEnabled}\n${this.data.weeklyNoteSource}\n${this.data.weeklyJournalName}\n${this.data.weeklyTaskHeading}\n${this.data.weekStartsOn}`; }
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
    this.preview.invalidate(date);
    this.plans.set(date, readAllEntries(text, this.data.noteHeading).sort((a, b) => a.start - b.start));
  }
  async syncDay(date: string) {
    return this.enqueue(async () => {
      await this.refreshPreview();
      try { await this.readDay(date); this.host.onChange(); }
      catch (error) { this.report(error); }
    });
  }
  syncDays(dates: Iterable<string>) {
    const days = [...new Set(dates)];
    if (this.data.weeklyTasksEnabled) for (const start of new Set(days.filter(day => !isWeeklyKey(day)).map(day => weekStart(day, this.data.weekStartsOn)))) days.push(weeklyKey(start));
    return this.enqueue(async () => {
      await this.refreshPreview();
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
  /** Internal storage primitive for a single explicitly supplied occurrence. No expansion. */
  saveRepeatCopy(link: RepeatLink, day: string, input: Omit<Activity, "id">, nested?: string) {
    return this.mutate(null, day, undefined, { ...input, id: "" }, undefined, true, nested, link);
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
      if (!fresh || fresh.before !== plan.before || fresh.after !== plan.after || fresh.snapshots.size !== plan.snapshots.size ||
        [...fresh.snapshots].some(([note, text]) => plan.snapshots.get(note) !== text)) {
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

  appendRepeatRule({ path }: Pick<SeriesSnapshot, "path">, link: RepeatLink, pattern: Pattern, item: Omit<Activity, "id">, nested: string) {
    return this.writeSeries(async file => {
      const parent = item.allDay ? "- [ ] " + item.name : serializeNoteBlock(item, "24h", item.plainBullet ? "bullet" : "checkbox");
      const { block } = seriesBlock(pattern, link, [parent, ...nestedLines(nested)]);
      const vault = this.app.vault;
      await vault.process(file, text => {
        if (file.path !== path || ruleFile(vault, this.data).path !== path) {
          throw new Error("The selected rules note changed. Reopen Create repeat rule.");
        }
        const rules = parseRepeatRules(text);
        if (rules.some(rule => rule.id === link.id)) throw new Error("That rule ID already exists. Choose another ID.");
        const { eol } = splitEol(text);
        const gap = !text || text.endsWith(eol + eol) ? "" : text.endsWith(eol) ? eol : eol + eol;
        const after = text + gap + block.replaceAll("\n", eol) + eol;
        const parsed = parseRepeatRules(after);
        if (parsed.length !== rules.length + 1 || parsed.at(-1)?.id !== link.id) {
          throw new Error("Check for an unclosed Markdown fence in the rules note.");
        }
        return after;
      });
    });
  }

  reviseSeries(edit: SeriesEdit, start: string, pattern: Pattern, task: Activity, nested?: string) {
    return this.updateSeries(edit.snapshot, async () => splitSeries(edit, start, pattern, task, nested));
  }

  manageDate(edit: SeriesEdit, action: "skip" | "undo" | "stop") {
    const { snapshot, rule, date } = edit;
    return this.updateSeries(snapshot, async () => {
      const active = activeSegment(snapshot.rules, rule, date);
      if (!active || (action === "stop" && rule.stop) || (action !== "undo" && active !== rule)) throw new Error("This date is outside the active schedule.");
      const chain = history(snapshot.rules, active);
      if (chain.some(r => r.pending)) throw new Error("Review recovery first.");
      if (action !== "stop") {
        const note = await findDailyNote(date, this.context());
        if (note) {
          const text = await this.app.vault.read(note);
          if (chain.some(r => countCopies(text, this.data.noteHeading, { id: r.id, date }))) {
            throw new Error("A saved copy already exists. Check repeat rules.");
          }
        }
      }
      return changeSchedule(snapshot.text, { id: rule.id, date }, action);
    });
  }

  startSeries(date: string, item: Activity, pattern: Pattern, nested?: string) {
    const original = this.plans.get(date)?.find(entry => entry.id === item.id);
    if (item.repeat || (item.id && (!original || repeatLink(original.raw[0])))) {
      this.report("This entry changed or already belongs to a series. Refresh before editing.");
      return Promise.resolve(false);
    }
    const link = { id: crypto.randomUUID(), date };
    return this.mutate(original ? date : null, date, original, item, undefined, true, nested, link, pattern);
  }

  updateSchedule(item: Activity, action: "skip" | "undo" | "stop") {
    const signature = this.signature();
    return this.enqueue(async () => {
      try {
        const info = item.repeat, link = info?.link;
        if (!info || !link || (action !== "stop" && !info.projected)) throw new Error("Choose a planned occurrence.");
        const vault = this.app.vault, file = ruleFile(vault, this.data);
        const before = await vault.read(file);
        if (ruleVersion(linkedRule(before, link), this.data.repeatNotePath) !== info.version) throw new Error("The series changed. Refresh and retry.");
        const after = changeSchedule(before, link, action);
        if (action !== "stop") {
          const daily = await findDailyNote(link.date, this.context());
          if (daily && countCopies(await vault.read(daily), this.data.noteHeading, link)) throw new Error("A saved copy already exists. Check repeat rules.");
        }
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

  private async mutate(from: string | null, to: string, original: NoteEntry | undefined, change: Activity | null, child?: { line: number; done: boolean }, allowAnyDate = false, nested?: string, newLink?: RepeatLink, pattern?: Pattern): Promise<boolean> {
    const signature = this.signature();
    return this.enqueue(async () => {
      let uncertainWrite = false;
      const writes: { file: TFile; before: string; after: string }[] = [];
      try {
        const guard = () => { if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry."); };
        guard();
        const preview = change?.repeat?.projected ? change.repeat : undefined;
        let expectedRules: string | undefined;
        if (preview && change) {
          const ref = preview.link;
          if (!ref || ref.date !== from || change.id !== "repeat:" + occurrenceKey(ref) || original ||
            !this.displayDay(ref.date).some(a => a.id === change.id && a.repeat?.version === preview.version)) {
            throw new Error("This occurrence changed. Refresh the calendar.");
          }
          if (!allowAnyDate && !weekDays(ref.date, this.data.weekStartsOn).includes(to)) throw new Error("Choose a date in this week.");
          newLink = ref;
          from = null; // Only the destination has a physical entry.
          nested ??= preview.nested;
          if (child) nested = nestedDraft(toggleChild(["", ...nestedLines(nested ?? "")], child.line, child.done));
        }
        if (pattern && newLink) {
          expectedRules = await this.app.vault.read(ruleFile(this.app.vault, this.data));
          guard();
          if (parseRepeatRules(expectedRules).some(rule => rule.pending?.scope.startsWith("new:"))) {
            throw new Error("Review recovery in TaskTime settings before creating another series.");
          }
          seriesBlock(pattern, newLink, ["- [ ] Preview"]);
          if (change?.name.includes("🔁")) throw new Error("Remove the Tasks recurrence marker first.");
        }
        const link = newLink ?? (original && repeatLink(original.raw[0]));
        if (link && !this.data.repeatsEnabled && (newLink || !change || from !== to)) {
          throw new Error("Enable repeats before saving, moving or deleting a linked occurrence.");
        }
        if (link && !pattern && this.data.repeatsEnabled && from !== to) {
          // Validate before prompting for a missing note, including on a retry to a different day.
          const rules = ruleFile(this.app.vault, this.data);
          expectedRules = await this.app.vault.read(rules);
          const rule = linkedRule(expectedRules, link);
          if (preview && ruleVersion(rule, this.data.repeatNotePath) !== preview.version) throw new Error("The series changed. Refresh and retry.");
          if (rule.pending || rule.inherited?.has(link.date) || rule.skipped.has(link.date) || (rule.saved.get(link.date) ?? null) !== from) {
            throw new Error("Repeat record unavailable or already saved. Check repeat rules.");
          }
          if (newLink && link.date !== to) {
            const originalDay = await findDailyNote(link.date, this.context());
            if (originalDay && countCopies(await this.app.vault.read(originalDay), this.data.noteHeading, link)) {
              throw new Error("An unregistered copy already exists on the original date.");
            }
          }
          guard();
        }
        if (link && this.data.repeatsEnabled && (isWeeklyKey(to) || (from && isWeeklyKey(from)))) {
          throw new Error("Linked occurrences must stay in Daily Notes. Unlink the copy before transferring it.");
        }
        if (change?.name.includes("<!-- tasktime:repeat=")) throw new Error("Repeat references cannot be entered in the title.");
        if (newLink && nested?.includes("<!-- tasktime:repeat=")) throw new Error("Nested repeat references are not supported.");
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
          if (!scheduling || !change || !this.data.repeatsEnabled || !this.data.repeatNotePath) return;
          const rules = parseRepeatRules(await this.app.vault.read(ruleFile(this.app.vault, this.data)));
          guard();
          const projected = mergeDay(to, entries, rules).filter(item => item.repeat?.projected && !item.allDay);
          if (findOverlap(projected, change.start, change.duration, link && "repeat:" + occurrenceKey(link))) {
            throw new Error("A repeating entry occupies that time. Choose another time.");
          }
        };
        // Check an unvisited destination before offering to create its note.
        if (scheduling && from !== to && this.data.repeatsEnabled && this.data.repeatNotePath) {
          const existing = await findDailyNote(to, this.context());
          if (!existing) await checkPreview([]);
          guard();
        }
        const targetFile = change ? (from === to ? sourceFile : await this.destination(to, signature)) : sourceFile;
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
        if (scheduling && change) {
          const entries = readAllEntries(targetText, heading);
          await checkPreview(entries);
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
        if (raw && nested !== undefined) raw.splice(1, raw.length - 1, ...nestedLines(nested));
        const repeat = pattern && link && raw
          ? await prepareSeries(this.app.vault, this.data, link, pattern, raw, targetFile, targetText)
          : link && this.data.repeatsEnabled
          ? await prepareRepeat(this.app.vault, this.data, link, from, change ? to : "skip", sourceFile, targetFile, sourceText, targetText)
          : undefined;
        if (expectedRules !== undefined && repeat?.before !== expectedRules) throw new Error("Repeat rules changed. Please retry.");
        if (newLink && raw) raw[0] = withRepeatLink(raw[0], newLink);
        const write = async (file: TFile, before: string, after: string) => {
          guard();
          if (before === after) return;
          if (repeat && file === targetFile && change && link && countCopies(after, heading, link) !== 1) throw new Error("The linked entry would not be readable in the selected note.");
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
              if (pattern && file === repeat.file && after === repeat.after && current === after) {
                uncertainWrite = false;
                return;
              }
              uncertainWrite = current !== before;
            }
            throw error;
          }
          writes.push({ file, before, after });
        };
        if (repeat) await write(repeat.file, repeat.before, repeat.pending);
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
        if (repeat) {
          for (const saved of writes) {
            if (await this.app.vault.read(saved.file) !== saved.after) throw new Error("A linked note changed while saving.");
          }
          await write(repeat.file, repeat.pending, repeat.after);
          writes.length = 0; // The transaction committed. A display refresh must never undo it.
        }
        guard();
        if (repeat) await this.refreshPreview();
        if (from) await this.readDay(from);
        if (from !== to) await this.readDay(to);
        this.host.onChange();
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
    return this.displayDay(date).find(item => item.id === id && item.repeat?.projected);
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
