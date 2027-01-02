import { noticeText } from "./task-links";
import { timerLabels } from "./timer-labels";
import { TimerSync } from "../application/timer-sync";
import { timerStage } from "./timer-stage";
import { timerOptions } from "./timer-options";
import { displayTaskName, effectivePriorityTags } from "../domain/priority";
import { keepFocusAwake, type ScreenState } from "./focus-wake-lock";
import { Modal, Notice, Platform, Setting } from "obsidian";
import type TaskTimePlugin from "../main";
import type { Activity } from "../core/types";
import { currentFreeSlot, currentTimerTask, type TimerSlot, scheduledStop, timerDeadline, timerSource, recordedMinutes, restoreRecording, startRecording, stopwatch, timerStartError, timerTarget, type Recording } from "../domain/activity-timer";
import { dateKey, formatClock, MIN_ACTIVITY, toMinutes, toTime } from "../domain/plan";
import { enabledActivityColors } from "./activity-tint";
import { confirmAction } from "./confirm-action";
import { renderDurationFields } from "./duration-fields";
import { showPicker, type TimerSetup } from "./planner/category-picker";

const key = "tasktime:activity-timer:v1";

export class ActivityTimer {
  private current?: Recording;
  private paintStage?: (now: number) => void;
  private busy = false;
  private disposed = false;
  private finishing = false;
  private dialog?: Modal;
  private status?: HTMLElement;
  private interval?: number;
  private wake?: ReturnType<typeof keepFocusAwake>;
  private screenState: ScreenState = "off";
  private screenButton?: HTMLButtonElement;
  private clocks = new Set<HTMLElement>();

  constructor(private plugin: TaskTimePlugin, private refresh: () => void) {}

  private shared?: TimerSync;
  private poll?: number;
  private reading = false;
  private pendingRead?: Promise<void>;
  private retry = false;
  private syncError = "";

  configureSync() {
    if (this.disposed || this.busy || this.reading) return;
    if (!this.plugin.data.activityTimerSync) {
      if (this.shared) {
        this.shared = undefined;
        if (this.poll !== undefined) window.clearInterval(this.poll);
        this.current = undefined;
        this.update();
        this.refresh();
      }
      return;
    }
    // Never publish a local recording that predates opt-in.
    if (this.shared || this.current) return;
    this.shared = new TimerSync(this.plugin.app, this.plugin.manifest?.dir);
    this.poll = window.setInterval(() => {
      if (!this.plugin.app.workspace.containerEl?.ownerDocument.hidden) void this.receive();
    }, 5000);
    void this.receive();
  }

  private reportSync(error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== this.syncError) new Notice("Timer sync · " + message, 9000);
    this.syncError = message;
  }

  receive() {
    if (!this.shared || this.disposed) return Promise.resolve();
    if (this.busy || this.reading) {
      this.retry = true;
      return this.pendingRead ?? Promise.resolve();
    }
    return this.pendingRead = this.pullTimer(this.shared);
  }

  private async pullTimer(shared: TimerSync) {
    this.reading = true;
    this.retry = false;
    try {
      const changed = await shared.pull();
      this.syncError = "";
      if (!changed || this.disposed || !this.plugin.data.activityTimerSync) return;
      const r = shared.recording;
      if (r?.stopNext && !r.stopped) await this.plugin.syncDay(r.day);
      if (this.disposed) return;
      this.reading = false;
      this.current = r;
      this.update();
      this.refresh();
      if (r?.stopped && shared.requested && shared.owner) {
        // Consume the request before saving. A restart during the write
        // leaves an explicit review, never a second automatic submission.
        if (await this.store(r)) await this.save(r, r.start, recordedMinutes(r), "requested");
      }
    } catch (error) {
      this.reportSync(error);
    } finally {
      this.reading = false;
      this.settled();
    }
  }

  private settled() {
    this.configureSync();
    if (this.retry && this.shared && !this.busy && !this.reading) void this.receive();
  }

  restore() {
    try {
      this.current = restoreRecording(this.plugin.app.loadLocalStorage?.(key));
    } catch {
      new Notice("Unable to read the activity timer on this device.");
      return;
    }
    const r = this.current;
    if (!r) {
      if (this.plugin.data.activityTimerSync) this.plugin.app.workspace.onLayoutReady(() => this.configureSync());
      return;
    }
    if (r.stopped) new Notice("Activity timer · Review your unsaved recording.");
    if (!r.stopNext || r.stopped) { this.update(); return; }
    // A returning timer can have passed both cutoffs. Read the schedule before deciding which came first.
    this.busy = true;
    this.plugin.app.workspace.onLayoutReady(() => {
      if (this.disposed || this.current !== r) return;
      void this.plugin.syncDay(r.day).finally(() => {
        if (this.disposed || this.current !== r) return;
        this.busy = false;
        this.update();
        this.refresh();
      });
    });
  }

  syncScreen() {
    if (!this.current || this.current.stopped || !this.plugin.data.activityTimerAwake) {
      this.wake?.dispose();
      this.wake = undefined;
      this.screenState = "off";
      this.paintScreen();
    } else if (!this.wake) {
      this.wake = keepFocusAwake(this.plugin.app.workspace.containerEl.ownerDocument, state => {
        this.screenState = state;
        this.paintScreen();
      });
    }
  }

  private paintScreen() {
    if (!this.screenButton) return;
    this.screenButton.setText({
      off: "Keep screen on", awake: "Screen stays on · Allow sleep", pending: "Requesting screen lock…",
      released: "Screen lock declined · Retry", unsupported: "Screen lock unavailable",
    }[this.screenState]);
    this.screenButton.disabled = this.screenState === "pending" || this.screenState === "unsupported";
    this.screenButton.setAttribute("aria-pressed", String(this.screenState === "awake"));
  }

  dispose() {
    this.disposed = true;
    if (this.poll !== undefined) window.clearInterval(this.poll);
    this.wake?.dispose();
    this.wake = undefined;
    if (this.interval !== undefined) window.clearInterval(this.interval);
    this.dialog?.close();
    this.clocks.clear();
    this.status?.remove();
  }

  get active() { return !!this.current; }

  get menuLabel() {
    const recording = this.current;
    if (!recording) return timerLabels.feature;
    if (recording.stopped !== undefined) return "Review timer";
    return "Timer · " + stopwatch(recording, Date.now()).replace(/^00:/, "");
  }

  private label(r: Recording) {
    const data = this.plugin.data;
    return displayTaskName(r.name, effectivePriorityTags(data), r.event, enabledActivityColors(data));
  }

  private async store(next?: Recording, requestSave = false) {
    if (this.reading) {
      const previous = this.current;
      await this.pendingRead;
      if (this.busy || this.current !== previous) return false;
    }
    if (this.disposed) return false;
    if (this.shared) {
      this.busy = true;
      try {
        await this.shared.write(next, requestSave);
        this.syncError = "";
      } catch (error) {
        this.reportSync(error);
        this.retry = true;
        return false;
      } finally {
        this.busy = false;
        if (this.retry) this.settled();
      }
      if (this.disposed) return false;
    } else if (!this.storeLocal(next)) return false;
    this.current = next;
    this.update();
    this.refresh();
    if (!next) this.configureSync();
    return true;
  }

  private storeLocal(next?: Recording) {
    try {
      this.plugin.app.saveLocalStorage(key, next ?? null);
    } catch {
      new Notice("Activity timer storage is unavailable. Check device storage.");
      if (next && !this.current) return false;
    }
    return true;
  }

  private update() {
    this.syncScreen();
    if (this.interval !== undefined) window.clearInterval(this.interval);
    const r = this.current;
    this.clocks.clear();
    if (this.dialog && r && !r.stopped) this.showRecording(r, this.dialog);
    else if (!r || !this.finishing) this.dialog?.close();
    if (!r) {
      this.status?.hide();
      return;
    }
    if (!Platform.isMobile) {
      this.status ??= this.plugin.addStatusBarItem();
      this.status.show();
      this.status.empty();
      const button = this.status.createEl("button", { cls: "tasktime-timer-status", attr: { title: r.name } });
      button.onclick = () => this.open();
      button.createSpan({ text: r.stopped ? timerLabels.review : "◉ " });
      if (!r.stopped) this.clock(button, r);
    }
    if (!r.stopped) {
      this.interval = window.setInterval(() => this.tick(), 1000);
      this.tick();
    }
  }

  private clock(parent: HTMLElement, r: Recording) {
    const node = parent.createSpan({ cls: "tasktime-stopwatch", text: stopwatch(r, Date.now()) });
    if (!r.stopped) this.clocks.add(node);
  }

  private tick() {
    const r = this.current;
    if (this.disposed || this.busy || !r || r.stopped) return;
    const now = Date.now();
    const at = timerSource(this.plugin.data) === r.source && r.stopNext
      ? scheduledStop(r, this.plugin.timerSchedule(r.day) ?? []) : undefined;
    if (this.reading) return;
    if (at && now >= at) {
      const stopped = { ...r, stopped: at };
      const remote = !!this.shared && !this.shared.owner;
      void this.store(stopped, remote).then(ok => {
        if (ok && !remote) void this.save(stopped, r.start, recordedMinutes(stopped), "automatic");
      });
      return;
    } else if (now >= r.deadline) {
      void this.store({ ...r, stopped: r.deadline }).then(ok => {
        if (ok) new Notice("Activity timer stopped at its limit or midnight. Review the recording before saving.", 10000);
      });
      return;
    }
    this.paintStage?.(now);
    const label = stopwatch(r, now);
    for (const node of this.clocks) {
      if (node.isConnected) node.setText(label);
      else this.clocks.delete(node);
    }
  }

  render(root: HTMLElement) {
    const r = this.current;
    if (!r) return;
    const bar = root.createDiv({ cls: "tasktime-activity-timer" });
    const details = bar.createEl("button", { attr: { title: r.name, "aria-label": "Activity timer · " + r.name } });
    details.createSpan({ text: this.label(r) });
    this.clock(details, r);
    details.onclick = () => this.open();
    const action = bar.createEl("button", { text: r.stopped ? "Review" : "Done", cls: "mod-cta" });
    action.onclick = () => { if (r.stopped) this.open(); else void this.finish(r); };
  }

  start(name: string, event: boolean, limit: number, task?: Activity, stopNext = this.plugin.data.activityTimerStopNext, minute?: number) {
    if (this.disposed || this.current || this.busy || !this.plugin.data.activityTimerEnabled) return;
    this.configureSync();
    if (!name.trim() || !Number.isInteger(limit) || limit < MIN_ACTIVITY || limit > 1440) return;
    const now = new Date();
    const recording = startRecording(this.plugin.data, now, name, event, limit, task, minute);
    recording.stopNext = stopNext;
    const error = timerStartError(recording, task ? this.plugin.timerSchedule(recording.day) ?? [] : [], now);
    if (error) {
      new Notice(error);
      return;
    }
    return this.shared ? this.startShared(recording) : this.store(recording);
  }

  private async startShared(recording: Recording) {
    if (this.reading) await this.pendingRead;
    if (this.current || this.busy || !this.shared || this.disposed) return false;
    return this.store(recording);
  }

  async quickAdd(slot: TimerSlot, ready: (setup: TimerSetup) => void) {
    if (this.busy || this.current || !this.plugin.data.activityTimerEnabled) return;
    await this.prepare({ slot, ready });
  }

  async fromEditor(task: Activity, takeEditor: () => Modal | undefined) {
    if (this.busy || this.current || !this.plugin.data.activityTimerEnabled) return;
    await this.prepare({ task, takeEditor });
  }

  private async prepare({ task, slot, ready, takeEditor }: {
    task?: Activity;
    slot?: TimerSlot;
    ready?: (setup: TimerSetup) => void;
    takeEditor?: () => Modal | undefined;
  }) {
    this.busy = true;
    const day = dateKey(new Date());
    try {
      await this.plugin.syncDay(day);
    } finally { this.busy = false; this.settled(); }
    const data = this.plugin.data;
    if (this.disposed || this.current || !data.activityTimerEnabled || day !== dateKey(new Date())) return;
    // Calendar actions may expire while the picker is open. Global starts have no time constraint.
    const available = () => {
      const now = new Date();
      if (slot && !currentFreeSlot(slot, this.plugin.timerSchedule(day), now)) return false;
      return !task || (currentTimerTask(day, task, now) && this.plugin.getPlan(day).some(a => a.id === task.id));
    };
    if (!available()) {
      new Notice("That time is no longer current. Choose the current activity or free time.");
      return;
    }
    const recording = startRecording(data, new Date(), task?.name ?? "", !!task?.plainBullet, data.activityTimerMinutes, task);
    const begin = (name: string, event: boolean, limit: number, stopNext: boolean, handoff: () => Modal | undefined, minute?: number) => {
      if (dateKey(new Date()) !== day || timerSource(this.plugin.data) !== recording.source) {
        new Notice("Day or settings changed. Reopen the activity timer.");
        return;
      }
      if (!available()) {
        new Notice("That time is no longer current. Choose the current activity or free time.");
        return;
      }
      void this.start(name, event, limit, task, stopNext, minute)?.then(started => {
        if (!started || !this.current || this.disposed) return;
        const existing = handoff();
        if (existing) this.showRecording(this.current, existing);
      });
    };
    if (!task) {
      const setup = { recording, start: begin };
      if (ready) ready(setup);
      else showPicker(this.plugin, enabledActivityColors(data) ?? [], setup);
      return;
    }
    const modal = takeEditor ? takeEditor() : new Modal(this.plugin.app);
    if (!modal) return;
    modal.setTitle(timerLabels.setup);
    const root = modal.contentEl;
    root.addClass("tasktime-dialog", "tasktime-timer-dialog");
    root.createEl("h3", { text: this.label(recording) });
    const options = timerOptions(root, this.plugin, recording, true);
    new Setting(root).setClass("tasktime-timer-actions")
      .addButton(button => button.setButtonText("Cancel").onClick(() => modal.close()))
      .addButton(button => button.setButtonText(timerLabels.start).setCta().onClick(() => {
        const chosen = options();
        if (!chosen) return;
        begin(task.name, !!task.plainBullet, chosen.limit, chosen.stopNext,
          () => root.isConnected ? modal : undefined, chosen.minute);
      }));
    if (!takeEditor) modal.open();
    else root.querySelector<HTMLButtonElement>(".mod-cta")?.focus({ preventScroll: true });
  }

  open(task?: Activity, slot?: TimerSlot) {
    if (this.busy) return;
    this.tick();
    if (this.busy) return;
    const r = this.current;
    if (!r) {
      const data = this.plugin.data;
      if (data.activityTimerEnabled) void this.prepare({ task, slot });
      return;
    }
    this.showRecording(r, this.dialog);
  }

  private showRecording(r: Recording, existing?: Modal) {
    const data = this.plugin.data;
    const modal = this.dialog = existing ?? new Modal(this.plugin.app);
    if (existing) {
      this.paintStage = undefined;
      this.screenButton = undefined;
      modal.contentEl.empty();
      modal.contentEl.scrollTop = 0;
      modal.modalEl.removeClass("tasktime-timer-live", "tasktime-timer-fullscreen");
    }
    modal.onClose = () => {
      if (this.dialog === modal) {
        this.dialog = undefined;
        this.screenButton = undefined;
        this.paintStage = undefined;
      }
    };
    const root = modal.contentEl;
    root.addClass("tasktime-dialog", "tasktime-timer-dialog");
    modal.setTitle(r.stopped ? timerLabels.review : timerLabels.feature);
    let controls: HTMLElement | undefined;
    if (r.stopped) {
      root.createEl("h3", { text: this.label(r) });
      this.clock(root, r);
      root.createEl("p", { text: r.day + " · " + formatClock(r.start, data.clockFormat) +
        (r.stopped === r.deadline ? " · Automatically stopped" : "") });
    } else {
      modal.modalEl.addClass("tasktime-timer-live");
      modal.modalEl.classList.toggle("tasktime-timer-fullscreen", data.activityTimerFullScreen);
      const stage = timerStage(root, this.plugin, r);
      this.clock(stage.clock, r);
      this.paintStage = stage.update;
      controls = root.createDiv({ cls: "tasktime-timer-controls" });
      const limits = controls.createEl("details");
      limits.createEl("summary", { text: "Timer limits" });
      const options = timerOptions(limits, this.plugin, r);
      limits.createEl("button", { text: "Apply limits" }).onclick = async () => {
        const chosen = options();
        if (!chosen || this.current !== r || this.busy) return;
        this.tick();
        if (this.current !== r) return;
        await this.store({ ...r, limit: chosen.limit, stopNext: chosen.stopNext, deadline: timerDeadline(r.started, chosen.limit) });
      };
      this.screenButton = controls.createEl("button", { cls: "tasktime-timer-awake" });
      this.paintScreen();
      this.screenButton.onclick = () => {
        if (this.wake && this.screenState === "released") { this.wake.setEnabled(true); return; }
        data.activityTimerAwake = !data.activityTimerAwake;
        void this.plugin.persist();
      };
    }
    if (this.shared && !this.shared.owner) {
      root.createEl("p", { text: "Shared timer · Save to the Daily Note on this device." });
    }
    if (r.scheduled) root.createEl("p", { text: "Updates the scheduled entry at " + formatClock(r.scheduled.start, data.clockFormat) + "." });
    let start = r.start, duration = recordedMinutes(r);
    if (r.stopped) {
      const editor = root.createDiv({ cls: "tasktime-editor" }).createDiv({ cls: "tasktime-editor-schedule" });
      renderDurationFields(editor, data.clockFormat, toTime(start), String(duration), (from, length) => {
        start = toMinutes(from);
        duration = Number(length);
      });
    }
    const actions = new Setting(root).setClass("tasktime-timer-actions");
    actions.addButton(button => button.setButtonText("Discard").onClick(async () => {
      if (!this.busy && await confirmAction(this.plugin.app, "Discard recording?", "Your schedule will stay unchanged.", "Discard")
        && !this.busy && this.current === r) await this.store();
    }));
    const nextStop = scheduledStop(r, this.plugin.timerSchedule(r.day) ?? []);
    if (r.stopped && duration < MIN_ACTIVITY && Date.now() < (nextStop ?? r.deadline)) {
      actions.addButton(button => button.setButtonText("Continue").onClick(async () => {
        if (!this.busy && this.current === r) {
          await this.store({ ...r, stopped: undefined });
        }
      }));
    }
    actions.addButton(button => button.setButtonText(r.stopped ? "Save" : "Done").setCta().onClick(() => {
      if (r.stopped) void this.save(r, start, duration);
      else void this.finish(r);
    }));
    if (controls) root.appendChild(controls);
    if (!existing) modal.open();
    else if (r.stopped) root.querySelector<HTMLButtonElement>(".mod-cta")?.focus({ preventScroll: true });
    if (!r.stopped) root.querySelector<HTMLElement>('[role="timer"]')?.focus({ preventScroll: true });
  }

  // Done takes the recording private before saving. Other devices see only
  // the closed session, even if a short range or note conflict needs review.
  private async finishShared(shared: TimerSync, stopped: Recording) {
    this.busy = true;
    try {
      this.plugin.app.saveLocalStorage(key, stopped);
      try {
        // The exact-content guard lets only one device finish this snapshot.
        await shared.write();
      } catch (error) {
        this.plugin.app.saveLocalStorage(key, null);
        throw error;
      }
      this.shared = undefined;
      if (this.poll !== undefined) window.clearInterval(this.poll);
      this.poll = undefined;
      if (this.disposed) return false;
      this.current = stopped;
      this.update();
      this.refresh();
      return true;
    } catch (error) {
      this.reportSync(error);
      this.retry = true;
      return false;
    } finally {
      this.busy = false;
      this.settled();
    }
  }

  private async finish(r: Recording) {
    const now = Date.now();
    if (this.reading) await this.pendingRead;
    if (this.busy || r !== this.current || r.stopped || this.disposed) return;
    this.tick();
    if (this.current !== r || this.busy || this.reading) return;
    const stopped = { ...r, stopped: Math.min(r.deadline, Math.max(now, r.started)) };
    // Keep the stopwatch mounted during the note write. A short or conflicting
    // recording can switch straight to review without dismissing the backdrop.
    this.finishing = true;
    try {
      const ok = this.shared ? await this.finishShared(this.shared, stopped) : await this.store(stopped);
      if (ok) await this.save(stopped, r.start, recordedMinutes(stopped));
    } finally {
      this.finishing = false;
    }
  }

  private async save(r: Recording, start: number, duration: number, mode: "manual" | "automatic" | "requested" = "manual") {
    const automatic = mode !== "manual";
    if (this.reading) await this.pendingRead;
    if (this.busy || this.current !== r || !r.stopped || this.disposed) return;
    this.busy = true;
    const shared = this.shared;
    let committed = false;
    try {
      const plugin = this.plugin;
      await plugin.syncTimerDay(r.day);
      if (this.disposed) return;
      let recording = r;
      if (automatic) {
        const cutoff = scheduledStop(r, plugin.timerSchedule(r.day) ?? []);
        // A peer may have seen a later booking. Never extend a stopped recording.
        if (mode === "requested" && cutoff && cutoff < r.stopped) {
          recording = { ...r, stopped: cutoff };
          duration = recordedMinutes(recording);
        }
        if (cutoff !== recording.stopped) throw new Error("Your schedule changed. Review the recording before saving.");
      }
      timerTarget(recording, plugin.data, plugin.getPlan(r.day), start, duration);
      if (shared) {
        await shared.claimSave();
        await shared.check();
        if (this.disposed) return;
      }
      const saved = await plugin.saveRecording(recording, start, duration, automatic);
      if (saved) {
        committed = true;
        shared?.saved();
        await this.store();
        if (automatic && plugin.data.showNotifications) new Notice(noticeText("Recording saved at the next activity · " + this.label(r),
          (target, newLeaf) => void plugin.openTaskLink(target, newLeaf, r.day)));
      }
    } catch (error) {
      new Notice(error instanceof Error ? error.message : String(error), 9000);
    } finally {
      if (shared && !committed) {
        try { await shared.releaseSave(); } catch (error) { this.reportSync(error); }
        this.retry = true;
      }
      this.busy = false;
      this.settled();
      if (!this.disposed && this.current === r && (!this.dialog || this.finishing)) {
        if (automatic) new Notice("Timer stopped · Review the recording before saving.", 9000);
        else this.open();
      }
    }
  }
}
