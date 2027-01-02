import { NoteCategoryTags } from "./ui/note-category-tags";
import { registerCategoryIcons, unregisterCategoryIcons } from "./ui/category-icons";
import { timerLabels } from "./ui/timer-labels";
import { confirmSlot } from "./ui/calendar/confirm-slot";
import { GettingStarted } from "./ui/getting-started";
import { FocusModal } from "./ui/focus-modal";
import { currentTimerTask, type Recording } from "./domain/activity-timer";
import { currentFocusTask } from "./domain/focus";
import { SeriesManager } from "./ui/series-manager";
import { activeSegment, type SeriesEdit } from "./notes/series";
import { duplicatePreset, type ActivityPreset } from "./domain/duplicate";
import { addDays, dateKey, nearestFreeStart } from "./domain/plan";
import { ruleVersion } from "./application/recurrence-service";
import type { Pattern } from "./notes/repeat-pattern";
import { activeDayHours, configuredHours, DEFAULT_HOURS } from "./domain/hours";
import { confirmAction } from "./ui/confirm-action";
import { Menu, Notice, Plugin, type TAbstractFile, type TFile } from "obsidian";
import { registerPlannerCommands } from "./application/commands";
import { parseRepeatRules } from "./notes/repeat-rules";
import { FutureRepeats } from "./application/future-repeats";
import { TaskService } from "./application/task-service";
import { repeatNotePath } from "./core/repeat-path";
import { configuration, legacyArchive, newEntryType } from "./core/config";
import type { Activity, TaskTimeData } from "./core/types";
import { endpointDate, isWeeklyKey, weekStart } from "./domain/weekly";
import { dateOfNote, findDailyNote, invalidateDailyNotes } from "./integrations/daily";
import { weeklyNote } from "./integrations/weekly-notes";
import { ActivityModal } from "./ui/modal";
import { RepeatRuleModal } from "./ui/repeat-rule-modal";
import { TaskTimeSettingTab } from "./ui/settings";
import type { TaskMenuPoint } from "./ui/task-actions";
import type { PlannerTarget } from "./ui/view";
import { TaskTimeView, VIEW_TYPE } from "./ui/view";

import { noticeText } from "./ui/task-links";
import { BlockClipboard } from "./ui/calendar/block-clipboard";
import { ActivityNotifications, type ScheduledEntry } from "./application/activity-notifications";
import { ActivityTimer } from "./ui/activity-timer";

export default class TaskTimePlugin extends Plugin {
  data!: TaskTimeData;
  private notifications?: ActivityNotifications;
  private async openNotification({ day, task, file }: ScheduledEntry) {
    if (this.stopped) return;
    await this.tasks.syncDay(day);
    if (this.stopped) return;
    const entry = this.getPlan(day).find(item => item.id === task.id);
    if (entry) return this.openActivityModal(day, entry);
    // Overnight Markdown is readable for alerts but cannot be edited by the day-only dialog.
    if (file && this.tasks.notePath(day) === file.path && "line" in task && typeof task.line === "number") {
      const [current] = (await this.tasks.notificationEntries([day])).filter(item => item.task.id === task.id);
      if (current && !this.stopped) {
        await this.app.workspace.getLeaf(false).openFile(file, { eState: { line: task.line } });
        return;
      }
    }
    if (!this.stopped) new Notice("This entry changed or was removed.");
  }
  readonly blockClipboard = new BlockClipboard((day, task, nested) => this.addActivity(day, task, nested), () => this.data.weekStartsOn,
    (day, target, newLeaf) => void this.openTaskLink(target, newLeaf, day));
  readonly activityTimer = new ActivityTimer(this, () => this.refreshViews());
  private tasks = new TaskService({
    getApp: () => this.app, getData: () => this.data, onChange: changed => this.refreshViews(changed),
    onCommit: (message, current, completed, slot) => {
      this.scheduleFeedback(message, current, completed);
      if (slot && current) {
        for (const { view } of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
          if (view instanceof TaskTimeView) confirmSlot(view.contentEl, slot, current);
        }
      }
    },
  });

  private noteTags?: NoteCategoryTags;
  private feedback?: Notice;
  private focusModal?: FocusModal;
  private refreshTimer?: number;
  private savedSources?: string;
  private generationTimer?: number;
  private futureRepeats?: FutureRepeats;
  private stopped = false;
  private generating = false;
  private lastDay = "";

  async generateRepeats(existingOnly = false) {
    const today = dateKey(new Date());
    const { repeatNotePath, noteSource, journalName, noteHeading } = this.data;
    const active = () => !this.stopped && this.data.repeatsEnabled && this.data.autoGenerateRepeats &&
      !!repeatNotePath && this.data.repeatNotePath === repeatNotePath && this.data.noteSource === noteSource &&
      this.data.journalName === journalName && this.data.noteHeading === noteHeading && today === dateKey(new Date());
    if (this.generating || !active()) return;
    this.generating = true;
    try {
      const ask = !existingOnly && this.data.askForRepeatNote;
      await this.tasks.generateDay(today, !ask, () => active() && (!ask || this.data.askForRepeatNote));
      if (!existingOnly && this.data.generateMissedRepeats) {
        for (let n = 1; n <= 7; n++) {
          await this.tasks.generateDay(addDays(today, -n), true, () => active() && this.data.generateMissedRepeats);
        }
      }
    } catch (error) { this.report(error); }
    finally { this.generating = false; }
  }

  async onload() {
    registerCategoryIcons();
    const saved: unknown = await this.loadData();
    this.data = configuration(saved);
    if (this.data.weeklyTasksEnabled && saved && typeof saved === "object" && "weeklyNoteSource" in saved) {
      const source = this.data.noteSource === "journals" ? "journals" : "periodic";
      if (saved.weeklyNoteSource !== source) {
        const provider = source === "journals" ? "Journals" : "Periodic Notes / Calendar";
        new Notice(`TaskTime now shares one note source. Weekly Tasks uses ${provider} to match your daily settings. No notes moved. Review Settings → TaskTime → Integrations.`, 15000);
      }
    }
    if (this.data.activityColors.some(rule => rule.pendingTags?.length)) {
      new Notice("TaskTime has previous category tags to review. Open Settings → TaskTime → Categories → Review note updates.", 12000);
    }
    this.noteTags = new NoteCategoryTags(this);
    this.savedSources = this.tasks.sourceSignature;
    const archive = legacyArchive(saved);
    if (archive) {
      // Failure stops migration before data.json can be overwritten. Never replace an existing archive.
      let path = "TaskTime legacy recovery.md";
      let index = 1;
      while (await this.app.vault.adapter.exists(path)) {
        if (await this.app.vault.adapter.read(path) === archive) break;
        path = `TaskTime legacy recovery ${++index}.md`;
      }
      if (!(await this.app.vault.adapter.exists(path))) await this.app.vault.create(path, archive);
      new Notice(`TaskTime: previous task data was preserved in ${path}. The planner now reads Daily Notes only.`, 12000);
    }
    if (JSON.stringify(saved) !== JSON.stringify(this.data)) await this.saveData(configuration(this.data));
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      this.notifications = new ActivityNotifications(this.app, () => this.data, days => this.tasks.notificationEntries(days),
        (entry, label) => {
          const notice = new Notice(noticeText(label, (target, newLeaf) => void this.openTaskLink(target, newLeaf, entry.day)), 10000);
          notice.containerEl.addEventListener("click", () => {
            void this.openNotification(entry).catch(error => this.report(error));
          }, { once: true });
        });
      this.notifications.configure();
      const tick = () => {
        const today = dateKey(new Date());
        if (this.lastDay === today || this.generating) return;
        this.lastDay = today;
        void this.generateRepeats();
      };
      tick();
      this.registerInterval(window.setInterval(tick, 60000));
      const future = new FutureRepeats(this.app, () => this.data, this.tasks, error => this.report(error));
      this.futureRepeats = future;
      this.registerEvent(this.app.vault.on("rename", file => future.schedule(file)));
      const created = new Set<string>();
      this.registerEvent(this.app.vault.on("create", file => {
        future.created(file);
        if (!this.data.repeatsEnabled || !this.data.repeatNotePath || !this.data.autoGenerateRepeats || !file.path.endsWith(".md")) return;
        created.add(file.path);
        window.clearTimeout(this.generationTimer);
        this.generationTimer = window.setTimeout(() => {
          const paths = new Set(created);
          created.clear();
          void findDailyNote(dateKey(new Date()), this.context()).then(note => {
            if (note && paths.has(note.path)) return this.generateRepeats(true);
          }).catch(error => this.report(error));
        }, 1000);
      }));
      if (this.data.repeatsEnabled && this.data.repeatNotePath) void this.checkPendingRepeats();
      this.app.workspace.detachLeavesOfType("tasktime-planner-view");
      this.app.workspace.detachLeavesOfType("tasktime-logbook-view");
    });
    this.registerView(VIEW_TYPE, (leaf) => new TaskTimeView(leaf, this));
    this.activityTimer.restore();
    const doc = this.app.workspace.containerEl?.ownerDocument;
    if (doc) this.registerDomEvent(doc, "visibilitychange", () => {
      if (!doc.hidden) void this.activityTimer.receive();
    });
    registerPlannerCommands(this, () => this.activateView());
    const settings = new TaskTimeSettingTab(this.app, this);
    this.addSettingTab(settings);
    const modified = new Set<string>();
    let rediscover = false;
    const refresh = (file?: TAbstractFile) => {
      if (file) {
        if (!file.path.endsWith(".md")) return;
        modified.add(file.path);
      } else {
        invalidateDailyNotes();
        rediscover = true;
      }
      if (this.refreshTimer !== undefined) window.clearTimeout(this.refreshTimer);
      this.refreshTimer = window.setTimeout(() => {
        this.refreshTimer = undefined;
        const paths = new Set(modified);
        modified.clear();
        const full = rediscover;
        rediscover = false;
        void (full ? this.syncAll() : this.tasks.syncModified(paths)).catch(error => this.report(error));
      }, 300);
    };
    this.registerEvent(this.app.vault.on("modify", refresh));
    const refreshPath = (file: TAbstractFile) => {
      refresh();
      const selected = this.data.repeatNotePath;
      if (selected && (selected === file.path || selected.startsWith(file.path + "/"))) settings.update();
    };
    this.registerEvent(this.app.vault.on("create", refreshPath));
    this.registerEvent(this.app.vault.on("delete", refreshPath));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      const selected = this.data.repeatNotePath;
      if (selected && (selected === oldPath || selected.startsWith(oldPath + "/"))) {
        this.data.repeatNotePath = repeatNotePath(file.path + selected.slice(oldPath.length));
        void this.saveData(configuration(this.data)).catch(error => this.report(error));
      }
      refreshPath(file);
    }));
  }
  onunload() {
    unregisterCategoryIcons();
    this.stopped = true;
    this.notifications?.stop();
    this.activityTimer.dispose();
    this.feedback?.hide();
    this.focusModal?.close();
    this.futureRepeats?.stop();
    if (this.generationTimer !== undefined) window.clearTimeout(this.generationTimer);
    if (this.refreshTimer !== undefined) window.clearTimeout(this.refreshTimer);
  }
  notePath(date: string) { return this.tasks.notePath(date); }
  timerSchedule(date: string) { return this.tasks.timerSchedule(date); }
  getPlan(date: string): Activity[] { return this.tasks.getPlan(date); }
  getAllDay(date: string): Activity[] { return this.tasks.getAllDay(date); }
  getWeeklyTasks(start: string): Activity[] { return this.tasks.getWeeklyTasks(start); }
  getWeeklyError(start: string) { return this.tasks.getWeeklyError(start); }
  planCategoryUpdates(rules: TaskTimeData["activityColors"]) { return this.tasks.planCategoryUpdates(rules); }
  async applyCategoryUpdates(plan: Awaited<ReturnType<TaskService["planCategoryUpdates"]>>, rules: TaskTimeData["activityColors"]) {
    try { await this.tasks.applyCategoryUpdates(plan, rules); }
    finally { await this.syncAll(); this.refreshViews(); }
  }
  resetNoteCache() { return this.tasks.resetNoteCache(); }
  private context() { return { app: this.app, noteSource: this.data.noteSource, journalName: this.data.journalName }; }

  openFocus(preferred?: string) {
    if (this.focusModal) return;
    this.focusModal = new FocusModal(this, () => { this.focusModal = undefined; }, preferred);
    this.focusModal.open();
  }

  private refreshViews(changed?: ReadonlySet<string>) {
    const today = dateKey(new Date());
    if (!changed || changed.has(today) || changed.has(addDays(today, 1))) this.focusModal?.refresh();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof TaskTimeView) leaf.view.refresh(changed);
  }
  async persist() {
    this.notifications?.configure();
    this.activityTimer.syncScreen();
    this.activityTimer.configureSync();
    if (!this.data.showNotifications) {
      this.feedback?.hide();
      this.feedback = undefined;
    }
    const sources = this.tasks.sourceSignature;
    await this.saveData(configuration(this.data));
    this.noteTags?.refresh();
    if (sources !== this.savedSources) {
      await this.syncAll();
      this.savedSources = sources;
    }
    this.refreshViews();
  }

  private async checkPendingRepeats() {
    const path = this.data.repeatNotePath;
    try {
      const file = this.app.vault.getFileByPath(path);
      if (!file) throw new Error("Repeat rules note missing. Check the selected path in settings.");
      const rules = parseRepeatRules(await this.app.vault.read(file));
      if (this.data.repeatsEnabled && this.data.repeatNotePath === path && rules.some(rule => rule.pending)) {
        new Notice("TaskTime: unfinished repeat save. Open Settings → TaskTime → Repeating tasks and events → Review recovery.", 12000);
      }
    } catch (error) { this.report(error); }
  }

  recoverRepeat() {
    return this.tasks.recoverRepeat(message => confirmAction(this.app, "Recover repeat record?", message, "Recover"));
  }

  syncTimerDay(day: string) { return this.tasks.syncTimerDay(day); }
  saveRecording(recording: Recording, start: number, duration: number, auto: boolean) {
    return this.tasks.saveRecording(recording, start, duration, auto);
  }
  async syncDay(date: string) { return this.tasks.syncDay(date); }
  syncInsightDays(dates: Iterable<string>, isCurrent: () => boolean) { return this.tasks.syncInsightDays(dates, isCurrent); }
  syncDays(dates: Iterable<string>) { return this.tasks.syncDays(dates); }
  async syncAll() { return this.tasks.syncAll(); }
  private report(error: unknown) {
    new Notice(`TaskTime: ${error instanceof Error ? error.message : String(error)}`, 10000);
  }

  async addActivity(date: string, input: Omit<Activity, "id">, nested?: string): Promise<boolean> { return this.tasks.addActivity(date, input, nested); }
  async saveActivityEdit(from: string, to: string, activity: Activity, nested?: string): Promise<boolean> { return this.tasks.saveActivityEdit(from, to, activity, nested); }
  async deleteActivity(date: string, id: string): Promise<boolean> { return this.tasks.deleteActivity(date, id); }
  async markBlockDone(date: string, id: string, done = true): Promise<boolean> { return this.tasks.markBlockDone(date, id, done); }
  async markChildDone(date: string, id: string, line: number, done: boolean): Promise<boolean> { return this.tasks.markChildDone(date, id, line, done); }
  async moveTaskToDate(from: string, id: string, to: string): Promise<boolean> { return this.tasks.moveTaskToDate(from, id, to); }
  async addWeeklyTask(start: string, name: string, nested?: string): Promise<boolean> { return this.tasks.addWeeklyTask(start, name, nested); }
  async saveWeeklyTask(start: string, task: Activity, nested?: string): Promise<boolean> { return this.tasks.saveWeeklyTask(start, task, nested); }
  async deleteWeeklyTask(start: string, id: string): Promise<boolean> { return this.tasks.deleteWeeklyTask(start, id); }
  openWeeklyTaskDialog(start: string, task?: Activity) {
    new ActivityModal(this.app, this, start, task, { start: 0, duration: 0, allDay: true }, undefined, undefined, true).open();
  }
  async transferWeekly(start: string, fromWeekly: boolean, id: string, day: string, time?: { start: number; duration: number }): Promise<boolean> { return this.tasks.transferWeekly(start, fromWeekly, id, day, time); }
  async markWeeklyDone(start: string, id: string, done: boolean, childLine?: number) { return this.tasks.markWeeklyDone(start, id, done, childLine); }
  showWeeklyTaskMenu(point: TaskMenuPoint, start: string, task: Activity, days: string[]) {
    const menu = new Menu();
    if (task.allDay) menu.addItem(item => item.setTitle("Duplicate task…").setIcon("copy").onClick(() => {
      const preset = duplicatePreset(task, 0, this.getWeeklyTasks(start));
      new ActivityModal(this.app, this, start, undefined, preset, undefined, undefined, true).open();
    }));
    this.addTypeConversion(menu, start, task, true);
    for (const day of days.filter(date => weekStart(date, this.data.weekStartsOn) === start)) menu.addItem(item => item.setTitle(`Move to ${day} (all-day)`).setIcon("calendar").onClick(() => {
      void this.transferWeekly(start, true, task.id, day);
    }));
    menu.showAtPosition(point);
  }
  async openWeeklyNote(start: string) {
    try { const file = await weeklyNote(start, { app: this.app, ...this.data });
      if (file) await this.app.workspace.openLinkText(file.path, "", false);
      else new Notice("No weekly note yet. Move a task here to create it.");
    } catch (error) { this.report(error); }
  }
  async moveAllDay(from: string, id: string, to: string, start?: number, duration = 30): Promise<boolean> { return this.tasks.moveAllDay(from, id, to, start, duration); }
  async moveTimedToAllDay(from: string, id: string, to: string, allowAnyDate = false): Promise<boolean> { return this.tasks.moveTimedToAllDay(from, id, to, allowAnyDate); }
  scheduleAllDay(date: string, activity: Activity) {
    this.openActivityModal(date, { ...activity, allDay: false, start: 9 * 60, duration: 30 });
  }
  private scheduleFeedback(message: string, current?: () => boolean, completed = false) {
    this.feedback?.hide();
    this.feedback = undefined;
    if (!this.data.showNotifications || !message || this.stopped || typeof createFragment !== "function") return;
    const fragment = createFragment();
    const status = fragment.createSpan({ cls: "tasktime-feedback", attr: { role: "status" } });
    if (completed || current) {
      status.createSpan({ cls: "tasktime-feedback-check", text: "✓", attr: { "aria-hidden": "true" } });
    }
    status.createSpan({ text: message });
    if (current) {
      const action = status.createEl("button", { text: "Undo", attr: { "aria-label": "Undo " + message.toLowerCase() } });
      action.onclick = event => {
        event.stopPropagation();
        if (action.disabled || this.stopped || !current()) return;
        action.disabled = true;
        void this.undoSchedule();
      };
    }
    this.feedback = new Notice(fragment, current ? 6500 : 1800);
  }

  get canUndoSchedule() { return this.tasks.canUndoSchedule; }
  async undoSchedule() {
    this.feedback?.hide();
    this.feedback = undefined;
    const restored = await this.tasks.undoSchedule();
    if (restored) this.scheduleFeedback("Schedule change undone");
    return restored;
  }
  copyActivity(from: string, id: string, to: string, start: number) {
    return this.tasks.copyActivity(from, id, to, start);
  }
  private duplicateActivity(date: string, task: Activity) {
    const start = task.allDay ? 540 : nearestFreeStart(this.getPlan(date), task.start + task.duration, task.duration);
    this.openActivityModal(start === null ? addDays(date, 1) : date, undefined, duplicatePreset(task, start ?? task.start, task.allDay ? this.getAllDay(date) : []));
  }
  async moveActivity(date: string, id: string, start: number, duration: number): Promise<boolean> { return this.tasks.moveActivity(date, id, start, duration); }
  async moveActivityToDay(from: string, id: string, to: string, start: number, duration: number): Promise<boolean> { return this.tasks.moveActivityToDay(from, id, to, start, duration); }
  openTaskFromList(date: string) {
    const timedEvent = this.data.timedTaskFormat === "mixed" && this.data.defaultEntryType === "event";
    this.openActivityModal(date, undefined, {
      start: configuredHours(activeDayHours(this.data) ?? DEFAULT_HOURS).from, duration: 30, allDay: !timedEvent,
    });
  }
  openActivityModal(date: string, activity?: Activity, preset?: ActivityPreset, onSaved?: () => void, onClosed?: () => void) {
    new ActivityModal(this.app, this, date, activity, preset, onSaved, onClosed).open();
  }
  async openTaskLink(target: string, newLeaf: boolean, date?: string) {
    try {
      const source = date ? isWeeklyKey(date) ? await weeklyNote(endpointDate(date), { app: this.app, ...this.data }) : await findDailyNote(date, this.context()) : null;
      await this.app.workspace.openLinkText(target, source?.path ?? "", newLeaf);
    } catch { new Notice("Could not open this note link."); }
  }
  async openDailyNote(date: string) {
    try {
      const file = await findDailyNote(date, this.context());
      if (!file) { new Notice("There is no Daily Note for this date yet. Add a task to create it."); return; }
      await this.app.workspace.openLinkText(file.path, "", false);
    } catch (error) { this.report(error); }
  }
  private addTypeConversion(menu: Menu, date: string, task: Activity, weekly = false) {
    if (this.data.timedTaskFormat !== "mixed" || task.allDay) return;
    menu.addItem(item => item.setTitle(task.plainBullet ? "Convert to task" : "Convert to event")
      .setIcon(task.plainBullet ? "square-check" : "diamond")
      .onClick(() => { void this.convertType(date, task, weekly); }));
  }

  private async convertType(date: string, task: Activity, weekly: boolean) {
    if (task.done && !await confirmAction(this.app, "Convert completed task to event?",
      `“${task.name}” will lose its completed checkbox. Subtasks keep their own checkboxes.`, "Convert to event")) return;
    if (this.data.timedTaskFormat !== "mixed") return;
    const updated = { ...task, plainBullet: !task.plainBullet, done: false };
    if (weekly) await this.saveWeeklyTask(date, updated);
    else await this.saveActivityEdit(date, date, updated);
  }

  async createRepeatRule() {
    try {
      const snapshot = await this.tasks.seriesSnapshot();
      new RepeatRuleModal(this.app, this.data.weekStartsOn, snapshot.path,
        (link, pattern, item, nested) => this.tasks.appendRepeatRule(snapshot, link, pattern, item, nested),
        newEntryType(this.data), this.data.showNotifications).open();
    } catch (error) { this.report(error); }
  }

  async manageRepeats() {
    try { new SeriesManager(this, await this.tasks.seriesSnapshot()).open(); }
    catch (error) { this.report(error); }
  }

  manageDate(edit: SeriesEdit, action: "skip" | "undo" | "stop") {
    return this.tasks.manageDate(edit, action);
  }

  reviseSeries(edit: SeriesEdit, start: string, pattern: Pattern, task: Activity, nested?: string) {
    return this.tasks.reviseSeries(edit, start, pattern, task, nested);
  }

  editSeries(edit: SeriesEdit) {
    new ActivityModal(this.app, this, edit.date, edit.rule.template, undefined, undefined, undefined, false, edit).open();
  }

  private async followingEdit(task: Activity): Promise<SeriesEdit | undefined> {
    try {
      const ref = task.repeat?.occurrence;
      if (!ref) return;
      const snapshot = await this.tasks.seriesSnapshot();
      const owner = snapshot.rules.find(r => r.id === ref.id);
      if (!owner || ruleVersion(owner, snapshot.path) !== task.repeat?.version) throw new Error("Series changed. Refresh the calendar.");
      const rule = activeSegment(snapshot.rules, owner, ref.date);
      if (!rule || rule.stop || rule.pending) throw new Error("Choose a current occurrence in Manage repeats.");
      return { snapshot, rule, date: ref.date };
    } catch (error) { this.report(error); }
  }

  async editFollowing(task: Activity) {
    const edit = await this.followingEdit(task);
    if (edit) this.editSeries(edit);
  }

  private async reviewedCopies(day: string, active: () => boolean, file?: TFile) {
    const result = await this.tasks.generateDay(day, !!file, active, file, async (ready, conflicts) => {
      if (!ready.length) {
        new Notice(conflicts.length ? "All remaining repeats have time conflicts." : "No planned repeats to save for " + day + ".");
        return false;
      }
      const excluded = conflicts.length ? ". Excluded due to conflicts — " + conflicts.map(a => a.name).join(", ") : "";
      const message = ready.map(a => a.name).join(", ") + excluded +
        ". Each entry saves separately. Canceling or a failed save stops the remaining entries.";
      return confirmAction(this.app, "Add repeats for " + day + "?", message, "Add " + ready.length);
    });
    if (result && (this.data.showNotifications || result.saved < result.total)) new Notice("Saved " + result.saved + " of " + result.total + " repeats for " + day + ".");
  }

  async addFutureRepeats(file: TFile) {
    const { repeatNotePath, noteSource, journalName } = this.data;
    const path = file.path;
    const active = () => !this.stopped && this.data.repeatsEnabled && this.data.generateFutureRepeats &&
      !!repeatNotePath && path !== repeatNotePath && this.data.repeatNotePath === repeatNotePath &&
      this.data.noteSource === noteSource && this.data.journalName === journalName &&
      file.path === path && this.app.vault.getFileByPath(path) === file;
    try {
      if (!active()) return;
      const day = await dateOfNote(file, this.context());
      if (!day || day <= dateKey(new Date())) {
        new Notice("Open a future Daily Note from your selected daily note source.");
        return;
      }
      await this.reviewedCopies(day, () => active() && day > dateKey(new Date()), file);
    } catch (error) { this.report(error); }
  }

  async addTodaysRepeats() {
    const today = dateKey(new Date());
    try {
      await this.reviewedCopies(today, () => !this.stopped && this.data.repeatsEnabled && today === dateKey(new Date()));
    } catch (error) { this.report(error); }
  }

  startSeries(date: string, item: Activity, pattern: Pattern, nested?: string) {
    return this.tasks.startSeries(date, item, pattern, nested);
  }
  async skipOccurrence(task: Activity) {
    if (!await this.tasks.updateSchedule(task, "skip")) return false;
    if (!this.data.showNotifications) return true;
    const message = createFragment();
    message.createSpan({ text: "Occurrence skipped. " });
    const undo = message.createEl("button", { text: "Undo skip" });
    const notice = new Notice(message, 12000);
    undo.onclick = () => { notice.hide(); void this.tasks.updateSchedule(task, "undo"); };
    return true;
  }
  private async stopSeries(task: Activity) {
    const edit = await this.followingEdit(task);
    if (edit && await confirmAction(this.app, "Stop repeating?", "Remove planned occurrences from " + edit.date +
      " onward? All saved Daily Note entries will stay in place.", "Stop repeating")) await this.manageDate(edit, "stop");
  }

  showTaskMenu(point: TaskMenuPoint, date: string, task: Activity, copy?: () => void) {
    const menu = new Menu();
    menu.addItem((item) => item.setTitle(task.plainBullet ? "Edit event…" : "Edit task…").setIcon("pencil").onClick(() => this.openActivityModal(date, task)));
    const now = new Date();
    if (this.data.activityTimerEnabled && currentTimerTask(date, task, now) && !this.activityTimer.active) {
      menu.addItem(item => item.setTitle(timerLabels.setup).setIcon("timer").onClick(() => {
        if (!currentTimerTask(date, task, new Date())) return;
        this.activityTimer.open(task);
      }));
    }
    if (currentFocusTask(date, task, now)) {
      menu.addItem(item => item.setTitle("Open focus mode").setIcon("focus").onClick(() => this.openFocus(task.id)));
    }
    if (copy) menu.addItem(item => item.setTitle("Copy").setIcon("copy").onClick(copy));
    menu.addItem(item => item.setTitle(task.plainBullet ? "Duplicate event…" : "Duplicate task…").setIcon("copy")
      .onClick(() => this.duplicateActivity(date, task)));
    if (task.repeat) {
      menu.addItem(item => item.setTitle("Create copy").setIcon("file-plus").onClick(() => { void this.saveActivityEdit(date, date, task); }));
      menu.addItem(item => item.setTitle("Skip this occurrence").setIcon("skip-forward").onClick(() => { void this.skipOccurrence(task); }));
      menu.addItem(item => item.setTitle("Edit repeating template…").setIcon("repeat").onClick(() => { void this.editFollowing(task); }));
      menu.addItem(item => item.setTitle("Manage repeats…").setIcon("list").onClick(() => { void this.manageRepeats(); }));
    }
    if (task.repeat) menu.addItem(item => item.setTitle("Stop repeating…").setIcon("circle-stop").onClick(() => { void this.stopSeries(task); }));
    this.addTypeConversion(menu, date, task);
    if (task.allDay) menu.addItem((item) => item.setTitle("Schedule…").setIcon("clock").onClick(() => this.scheduleAllDay(date, task)));
    else menu.addItem((item) => item.setTitle("Move to all-day").setIcon("calendar").onClick(() => { void this.moveTimedToAllDay(date, task.id, date); }));
    if (!task.plainBullet) menu.addItem((item) => item.setTitle(task.done ? "Mark unfinished" : "Mark complete").setIcon("check").onClick(() => { void this.markBlockDone(date, task.id, !task.done); }));
    menu.addItem((item) => item.setTitle("Open Daily Note").setIcon("file-text").onClick(() => { void this.openDailyNote(date); }));
    if (this.data.weeklyTasksEnabled && !task.repeat) menu.addItem(item => item.setTitle("Move to weekly note").setIcon("calendar-range").onClick(() => {
      void this.transferWeekly(weekStart(date, this.data.weekStartsOn), false, task.id, date);
    }));
    if (!task.repeat) menu.addSeparator();
    if (!task.repeat) menu.addItem((item) => item.setTitle(task.plainBullet ? "Delete event…" : "Delete task…").setIcon("trash").onClick(() => {
      void this.confirmDeleteTask(date, task);
    }));
    menu.showAtPosition(point);
  }
  private async confirmDeleteTask(date: string, task: Activity) {
    if (await confirmAction(this.app, task.plainBullet ? "Delete event?" : "Delete task?", `Delete “${task.name}” and its child items from the daily note?`)) {
      await this.deleteActivity(date, task.id);
    }
  }
  async openPlannerView(target: PlannerTarget) {
    const current = target === "today" || target === "previous" || target === "next" ? this.app.workspace.getActiveViewOfType(TaskTimeView) : null;
    const view = current ?? await this.revealSidebar();
    view?.showPlanner(target);
  }
  openGuide() { new GettingStarted(this).open(); }
  openToday() { void this.activateView(); }
  async openInMainPane() {
    const workspace = this.app.workspace;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((leaf) => leaf.getRoot() === workspace.rootSplit);
    const leaf = existing ?? workspace.getLeaf("tab");
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
  private async activateView() {
    const view = await this.revealSidebar();
    view?.showToday();
  }
  private async revealSidebar() {
    const workspace = this.app.workspace;
    const existing = workspace.getLeavesOfType(VIEW_TYPE)
      .find(leaf => leaf.getRoot() === workspace.rightSplit || leaf.getRoot() === workspace.leftSplit);
    const leaf = existing ?? workspace.getRightLeaf(false);
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: false });
    await workspace.revealLeaf(leaf);
    return leaf.view instanceof TaskTimeView ? leaf.view : undefined;
  }
}
