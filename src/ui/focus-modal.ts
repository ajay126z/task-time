import { keepFocusAwake, type ScreenState } from "./focus-wake-lock";
import { enabledActivityColors, tintActivity } from "./activity-tint";
import { Modal, Notice } from "obsidian";
import type TaskTimePlugin from "../main";
import type { Activity } from "../core/types";
import { activeAt, countdown, focusProgress, focusSchedule, focusTransition } from "../domain/focus";
import { addDays, dateKey, formatClock, formatDuration } from "../domain/plan";
import { effectivePriorityTags } from "../domain/priority";
import { calendarTitle } from "./activity-display";
import { activityDisplay } from "../core/config";

/** A live projection of the schedule. Only an explicit completion can write to a note. */
export class FocusModal extends Modal {
  private timer?: number;
  private wake?: ReturnType<typeof keepFocusAwake>;
  private screenState: ScreenState = "off";
  private screenButton?: HTMLButtonElement;
  private day = "";
  private loading = false;
  private saving = false;
  private minute = -1;
  private nextChange = 0;
  private updateTime?: (seconds: number) => void;

  constructor(private plugin: TaskTimePlugin, private closed: () => void, private preferred?: string) {
    super(plugin.app);
  }

  onOpen() {
    this.modalEl.addClass("tasktime-focus");
    this.modalEl.classList.toggle("tasktime-focus-fullscreen", this.plugin.data.focusFullScreen);
    this.setTitle("Focus mode");
    // The modal can have its own document without screen wake permissions.
    this.wake = keepFocusAwake(this.app.workspace.containerEl.ownerDocument, state => {
      this.screenState = state;
      this.updateScreenButton();
    });
    this.timer = this.contentEl.win.setInterval(() => this.refresh(false), 1000);
    this.refresh();
  }

  private updateScreenButton() {
    const button = this.screenButton;
    if (!button) return;
    const state = this.screenState;
    button.disabled = state === "unsupported";
    button.setAttribute("aria-pressed", String(state === "awake"));
    button.setText({
      unsupported: "Keep screen on unavailable",
      released: "Screen may sleep · Retry",
      off: "Keep screen on",
      pending: "Keeping screen on… Cancel",
      awake: "Screen stays on · Allow sleep",
    }[state]);
  }

  private stop() {
    this.contentEl.win.clearInterval(this.timer);
    this.timer = undefined;
    this.updateTime = undefined;
    this.screenButton = undefined;
    this.wake?.dispose();
    this.wake = undefined;
  }

  onClose() {
    this.stop();
    this.contentEl.empty();
    this.closed();
  }

  refresh(force = true) {
    if (this.timer === undefined || this.saving || this.loading) return;
    const now = new Date();
    const day = dateKey(now);
    if (day !== this.day) {
      if (this.day) this.preferred = undefined;
      this.day = day;
      this.loading = true;
      this.contentEl.setText("Loading schedule…");
      void this.plugin.syncDays([day, addDays(day, 1)]).then(() => {
        this.loading = false;
        this.refresh();
      }, () => {
        this.loading = false;
        this.contentEl.setText("Could not load the schedule. Reopen Focus mode to retry.");
        this.stop();
      });
      return;
    }
    const minute = now.getHours() * 60 + now.getMinutes();
    // Keep the keyboard focus and links intact while only the countdown changes.
    if (force || minute < this.minute || minute >= this.nextChange) this.draw(day, minute);
    this.minute = minute;
    this.updateTime?.(minute * 60 + now.getSeconds());
  }

  private draw(day: string, minute: number) {
    const { contentEl: root, plugin } = this;
    const tomorrow = addDays(day, 1);
    const state = focusSchedule(plugin.getPlan(day), plugin.getPlan(tomorrow), minute, this.preferred);
    const { current, next } = state;
    this.nextChange = Math.min(current ? current.start + current.duration : 1440,
      next && !state.tomorrow ? next.start : 1440);
    const clock = (m: number) => formatClock(m, plugin.data.clockFormat);
    const title = (el: HTMLElement, task: Activity, date: string) => {
      calendarTitle(el, task, { ...activityDisplay(plugin.data, "focus"), priorityTags: effectivePriorityTags(plugin.data),
        activityColors: enabledActivityColors(plugin.data) }, (target, newLeaf) => {
        this.close();
        void plugin.openTaskLink(target, newLeaf, date);
      }, true);
    };
    root.empty();
    this.updateTime = undefined;
    const stage = root.createDiv({ cls: "tasktime-focus-stage", attr: { "aria-live": "polite" } });
    const colors = enabledActivityColors(plugin.data);
    if (current) {
      const tint = tintActivity(stage, current.name, colors);
      const end = current.start + current.duration;
      const endLabel = end === 1440 && plugin.data.clockFormat === "24h" ? "24:00" : clock(end);
      stage.createDiv({ cls: "tasktime-focus-type", text: current.plainBullet ? "Event" : "Task" });
      title(stage.createEl("h2"), current, day);
      stage.createDiv({ cls: "tasktime-focus-range", text: clock(current.start) + " – " + endLabel });
      const ring = root.createDiv({ cls: "tasktime-focus-ring" });
      if (tint) ring.style.setProperty("--tt-ring-color", tint);
      const meter = ring.createDiv({ cls: "tasktime-focus-percent", attr: {
        role: "progressbar", "aria-label": "Activity elapsed", "aria-valuemin": "0", "aria-valuemax": "100",
      } });
      const timer = ring.createDiv({ cls: "tasktime-focus-time", attr: { role: "timer", "aria-label": "Time remaining" } });
      ring.createDiv({ cls: "tasktime-focus-caption", text: "remaining" });
      this.updateTime = seconds => {
        const { remaining, percent } = focusProgress(current, seconds);
        timer.setText(countdown(remaining));
        timer.classList.toggle("is-long", remaining >= 3600);
        ring.style.setProperty("--tt-elapsed", percent + "%");
        const value = String(Math.floor(percent));
        if (meter.getAttribute("aria-valuenow") !== value) {
          meter.setAttribute("aria-valuenow", value);
          meter.setText(value + "% elapsed");
        }
      };
    } else {
      stage.createEl("h2", { text: "Free time" });
      if (next) {
        const start = (next.start + (state.tomorrow ? 1440 : 0)) * 60;
        const timer = root.createDiv({ cls: "tasktime-focus-time", attr: { role: "timer", "aria-label": "Time until next activity" } });
        root.createDiv({ cls: "tasktime-focus-caption", text: "until next activity" });
        this.updateTime = seconds => timer.setText(countdown(start - seconds));
      }
    }
    const upcoming = root.createDiv({ cls: "tasktime-focus-next" });
    if (next) {
      tintActivity(upcoming, next.name, colors);
      upcoming.createSpan({ cls: "tasktime-focus-next-label", text: state.tomorrow ? "Next · Tomorrow" : "Next" });
      upcoming.createSpan({ cls: "tasktime-focus-next-time", text: clock(next.start) });
      title(upcoming.createEl("strong"), next, state.tomorrow ? tomorrow : day);
      const info = [next.plainBullet ? "Event" : "Task", formatDuration(next.duration)];
      if (current) {
        const gap = focusTransition(current, next, state.tomorrow);
        info.push(gap === 0 ? "Back to back" : gap > 0 ? formatDuration(gap) + " break" : "Starts during this activity");
      }
      upcoming.createDiv({ cls: "tasktime-focus-transition", text: info.join(" · ") });
    } else upcoming.setText("Nothing else scheduled through tomorrow");
    this.screenButton = root.createEl("button", { cls: "tasktime-focus-awake", attr: { type: "button" } });
    this.screenButton.onclick = () => this.wake?.setEnabled(this.screenState !== "awake" && this.screenState !== "pending");
    this.updateScreenButton();
    const actions = root.createDiv({ cls: "tasktime-focus-actions" });
    actions.createEl("button", { text: "Close" }).onclick = () => this.close();
    if (current && !current.plainBullet) {
      const complete = actions.createEl("button", { cls: "mod-cta", text: "Complete" });
      complete.onclick = () => {
        const now = new Date();
        if (day !== dateKey(now) || !activeAt(current, now.getHours() * 60 + now.getMinutes())) {
          this.refresh();
          return;
        }
        this.saving = true;
        complete.disabled = true;
        void plugin.markBlockDone(day, current.id).catch(() => {
          new Notice("TaskTime: Could not complete this task. Check the Daily Note.");
        }).finally(() => {
          this.saving = false;
          this.refresh();
        });
      };
    }
  }
}
