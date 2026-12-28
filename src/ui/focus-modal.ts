import { enabledActivityColors, tintActivity } from "./activity-tint";
import { Modal, Notice } from "obsidian";
import type TaskTimePlugin from "../main";
import type { Activity } from "../core/types";
import { activeAt, countdown, focusSchedule } from "../domain/focus";
import { addDays, dateKey, formatClock } from "../domain/plan";
import { displayTaskName, effectivePriorityTags } from "../domain/priority";
import { renderTaskTitle } from "./task-links";

/** A live projection of the schedule. Only an explicit completion can write to a note. */
export class FocusModal extends Modal {
  private timer?: number;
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
    this.setTitle("Focus mode");
    this.timer = window.setInterval(() => this.refresh(false), 1000);
    this.refresh();
  }

  onClose() {
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.updateTime = undefined;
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
        window.clearInterval(this.timer);
        this.timer = undefined;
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
      const name = displayTaskName(task.name, effectivePriorityTags(plugin.data), task.plainBullet, enabledActivityColors(plugin.data));
      renderTaskTitle(el, name, (target, newLeaf) => {
        this.close();
        void plugin.openTaskLink(target, newLeaf, date);
      });
    };
    root.empty();
    this.updateTime = undefined;
    const stage = root.createDiv({ cls: "tasktime-focus-stage", attr: { "aria-live": "polite" } });
    if (current) {
      tintActivity(stage, current.name, enabledActivityColors(plugin.data));
      const end = current.start + current.duration;
      const endLabel = end === 1440 && plugin.data.clockFormat === "24h" ? "24:00" : clock(end);
      stage.createDiv({ cls: "tasktime-focus-type", text: current.plainBullet ? "Event" : "Task" });
      title(stage.createEl("h2"), current, day);
      stage.createDiv({ cls: "tasktime-focus-range", text: clock(current.start) + " – " + endLabel });
      const timer = root.createDiv({ cls: "tasktime-focus-time", attr: { role: "timer", "aria-label": "Time remaining" } });
      root.createDiv({ cls: "tasktime-focus-caption", text: "remaining" });
      const bar = root.createEl("progress", { attr: { max: String(current.duration * 60), "aria-label": "Activity elapsed" } });
      this.updateTime = seconds => {
        timer.setText(countdown(end * 60 - seconds));
        bar.value = seconds - current.start * 60;
      };
    } else {
      stage.createEl("h2", { text: "Free time" });
      stage.createDiv({ cls: "tasktime-focus-range", text: "Nothing scheduled right now" });
    }
    const upcoming = root.createDiv({ cls: "tasktime-focus-next" });
    if (next) {
      tintActivity(upcoming, next.name, enabledActivityColors(plugin.data));
      upcoming.createSpan({ cls: "tasktime-focus-next-label", text: state.tomorrow ? "Next · Tomorrow" : "Next" });
      upcoming.createSpan({ cls: "tasktime-focus-next-time", text: clock(next.start) });
      title(upcoming.createEl("strong"), next, state.tomorrow ? tomorrow : day);
    } else upcoming.setText("Nothing else scheduled through tomorrow");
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
