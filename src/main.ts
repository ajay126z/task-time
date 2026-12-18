import { SeriesManager } from "./ui/series-manager";
import { activeSegment, type SeriesEdit } from "./notes/series";
import { dateKey } from "./domain/plan";
import { ruleVersion } from "./application/recurrence-service";
import type { Pattern } from "./notes/repeat-pattern";
import { activeDayHours, DEFAULT_HOURS } from "./domain/hours";
import { confirmAction } from "./ui/confirm-action";
import { Menu, Notice, Plugin } from "obsidian";
import { registerPlannerCommands } from "./application/commands";
import { parseRepeatRules } from "./notes/repeat-rules";
import { TaskService } from "./application/task-service";
import { repeatPreview } from "./ui/repeat-preview";
import { repeatNotePath } from "./core/repeat-path";
import { configuration, legacyArchive } from "./core/config";
import type { Activity, TaskTimeData } from "./core/types";
import { endpointDate, isWeeklyKey, weekStart } from "./domain/weekly";
import { findDailyNote, invalidateDailyNotes } from "./integrations/daily";
import { weeklyNote } from "./integrations/weekly-notes";
import { ActivityModal } from "./ui/modal";
import { RepeatRuleModal } from "./ui/repeat-rule-modal";
import { TaskTimeSettingTab } from "./ui/settings";
import type { TaskMenuPoint } from "./ui/task-actions";
import type { PlannerTarget } from "./ui/view";
import { TaskTimeView, VIEW_TYPE } from "./ui/view";

export default class TaskTimePlugin extends Plugin {
  data!: TaskTimeData;
  private tasks = new TaskService({
    getApp: () => this.app, getData: () => this.data, onChange: () => this.refreshViews(),
  });

  private refreshTimer?: number;
  private readonly repeatExtensions: typeof repeatPreview[] = [];

  updateRepeatPreview() {
    this.repeatExtensions.length = 0;
    if (this.data.hideRepeatMetadata) this.repeatExtensions.push(repeatPreview);
    this.app.workspace.updateOptions();
  }

  async onload() {
    const saved: unknown = await this.loadData();
    this.data = configuration(saved);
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
    await this.saveData(configuration(this.data));
    this.app.workspace.onLayoutReady(() => {
      if (this.data.repeatsEnabled && this.data.repeatNotePath) void this.checkPendingRepeats();
      this.app.workspace.detachLeavesOfType("tasktime-planner-view");
      this.app.workspace.detachLeavesOfType("tasktime-logbook-view");
    });
    if (this.data.hideRepeatMetadata) this.repeatExtensions.push(repeatPreview);
    this.registerEditorExtension(this.repeatExtensions);
    this.registerView(VIEW_TYPE, (leaf) => new TaskTimeView(leaf, this));
    registerPlannerCommands(this, () => this.activateView());
    this.addSettingTab(new TaskTimeSettingTab(this.app, this));
    const refresh = () => {
      invalidateDailyNotes();
      if (this.refreshTimer !== undefined) window.clearTimeout(this.refreshTimer);
      this.refreshTimer = window.setTimeout(() => { this.refreshTimer = undefined; void this.syncAll(); }, 300);
    };
    this.registerEvent(this.app.vault.on("modify", refresh));
    this.registerEvent(this.app.vault.on("create", refresh));
    this.registerEvent(this.app.vault.on("delete", refresh));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      refresh();
      const selected = this.data.repeatNotePath;
      if (selected && (selected === oldPath || selected.startsWith(oldPath + "/"))) {
        this.data.repeatNotePath = repeatNotePath(file.path + selected.slice(oldPath.length));
        void this.saveData(configuration(this.data)).catch(error => this.report(error));
      }
    }));
  }
  onunload() {
    if (this.refreshTimer !== undefined) window.clearTimeout(this.refreshTimer);
  }
  getPlan(date: string): Activity[] { return this.tasks.getPlan(date); }
  getAllDay(date: string): Activity[] { return this.tasks.getAllDay(date); }
  getWeeklyTasks(start: string): Activity[] { return this.tasks.getWeeklyTasks(start); }
  getWeeklyError(start: string) { return this.tasks.getWeeklyError(start); }
  resetNoteCache() { return this.tasks.resetNoteCache(); }
  private context() { return { app: this.app, noteSource: this.data.noteSource, journalName: this.data.journalName }; }

  private refreshViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof TaskTimeView) leaf.view.refresh();
  }
  async persist() { await this.saveData(configuration(this.data)); await this.syncAll(); this.refreshViews(); }

  private async checkPendingRepeats() {
    const path = this.data.repeatNotePath;
    try {
      const file = this.app.vault.getFileByPath(path);
      if (!file) throw new Error("Repeat rules note missing. Check the selected path in settings.");
      const rules = parseRepeatRules(await this.app.vault.read(file));
      if (this.data.repeatsEnabled && this.data.repeatNotePath === path && rules.some(rule => rule.pending)) {
        new Notice("TaskTime: unfinished repeat save. Open Settings → TaskTime → Review recovery.", 12000);
      }
    } catch (error) { this.report(error); }
  }

  recoverRepeat() {
    return this.tasks.recoverRepeat(message => confirmAction(this.app, "Recover repeat record?", message, "Recover"));
  }

  async syncDay(date: string) { return this.tasks.syncDay(date); }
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
  async moveActivity(date: string, id: string, start: number, duration: number): Promise<boolean> { return this.tasks.moveActivity(date, id, start, duration); }
  async moveActivityToDay(from: string, id: string, to: string, start: number, duration: number): Promise<boolean> { return this.tasks.moveActivityToDay(from, id, to, start, duration); }
  openTaskFromList(date: string) {
    new ActivityModal(this.app, this, date, undefined, { start: (activeDayHours(this.data) ?? DEFAULT_HOURS).startHour * 60, duration: 30, allDay: true }).open();
  }
  openActivityModal(date: string, activity?: Activity, preset?: { start: number; duration: number; allDay?: boolean; name?: string }, onSaved?: () => void, onClosed?: () => void) {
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
        (link, pattern, item, nested) => this.tasks.appendRepeatRule(snapshot, link, pattern, item, nested)).open();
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

  async editException(snapshot: SeriesEdit["snapshot"], id: string, date: string, target: string) {
    try {
      const latest = await this.tasks.seriesSnapshot();
      if (latest.path !== snapshot.path || latest.text !== snapshot.text) throw new Error("Rules changed. Reopen Manage repeats.");
      await this.syncDay(target);
      const matches = [...this.getPlan(target), ...this.getAllDay(target)].filter(item => {
        const link = item.repeat?.link;
        return !item.repeat?.projected && link?.id === id && link.date === date;
      });
      if (matches.length !== 1) throw new Error("Cannot identify one visible saved entry. Check your timed format and repeat rules.");
      this.openActivityModal(target, matches[0]);
    } catch (error) { this.report(error); }
  }

  private async followingEdit(task: Activity): Promise<SeriesEdit | undefined> {
    try {
      const ref = task.repeat?.link;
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

  async addTodaysRepeats() {
    const today = dateKey(new Date());
    try {
      const snapshot = await this.tasks.seriesSnapshot();
      if (snapshot.rules.some(rule => rule.pending)) throw new Error("Review recovery before adding today’s repeats.");
      await this.syncDay(today);
      const planned = [...this.getAllDay(today), ...this.getPlan(today)].filter(a => a.repeat?.projected);
      const ready = planned.filter(a => !a.repeat?.conflict);
      const clashes = planned.filter(a => a.repeat?.conflict);
      if (!ready.length) { new Notice(clashes.length ? "All remaining repeats have time conflicts." : "No planned repeats to save today."); return; }
      const message = ready.map(a => a.name).join(", ") + (clashes.length ? ". Excluded due to conflicts — " + clashes.map(a => a.name).join(", ") : "") +
        ". Each entry saves separately. Canceling or a failed save stops the remaining entries.";
      if (!await confirmAction(this.app, "Add repeats for " + today + "?", message, "Add " + ready.length)) return;
      let saved = 0;
      for (const task of ready) {
        if (!await this.saveActivityEdit(today, today, task)) break;
        saved++;
      }
      new Notice("Saved " + saved + " of " + ready.length + " repeats.");
    } catch (error) { this.report(error); }
  }

  startSeries(date: string, item: Activity, pattern: Pattern, nested?: string) {
    return this.tasks.startSeries(date, item, pattern, nested);
  }
  async skipOccurrence(task: Activity) {
    if (!await this.tasks.updateSchedule(task, "skip")) return false;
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

  showTaskMenu(point: TaskMenuPoint, date: string, task: Activity) {
    const menu = new Menu();
    menu.addItem((item) => item.setTitle(task.plainBullet ? "Edit event…" : "Edit task…").setIcon("pencil").onClick(() => this.openActivityModal(date, task)));
    if (task.repeat?.projected) {
      menu.addItem(item => item.setTitle("Add to Daily Note").setIcon("file-plus").onClick(() => { void this.saveActivityEdit(date, date, task); }));
      menu.addItem(item => item.setTitle("Skip this occurrence").setIcon("skip-forward").onClick(() => { void this.skipOccurrence(task); }));
    }
    if (task.repeat) {
      menu.addItem(item => item.setTitle("Edit this and following…").setIcon("repeat").onClick(() => { void this.editFollowing(task); }));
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
    if (!task.repeat?.projected) menu.addSeparator();
    if (!task.repeat?.projected) menu.addItem((item) => item.setTitle(task.repeat ? "Delete this occurrence…" : task.plainBullet ? "Delete event…" : "Delete task…").setIcon("trash").onClick(() => {
      void this.confirmDeleteTask(date, task);
    }));
    menu.showAtPosition(point);
  }
  private async confirmDeleteTask(date: string, task: Activity) {
    if (await confirmAction(this.app, task.plainBullet ? "Delete event?" : "Delete task?", `Delete “${task.name}” and its child items from the daily note?${task.repeat ? " Its original date will be skipped." : ""}`)) {
      await this.deleteActivity(date, task.id);
    }
  }
  async openPlannerView(target: PlannerTarget) {
    const current = target === "today" ? this.app.workspace.getActiveViewOfType(TaskTimeView) : null;
    const view = current ?? await this.revealSidebar();
    view?.showPlanner(target);
  }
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
