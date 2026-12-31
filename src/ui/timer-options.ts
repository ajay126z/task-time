import { Notice, Setting } from "obsidian";
import type TaskTimePlugin from "../main";
import { nextActivity, timerDeadline, type Recording } from "../domain/activity-timer";
import { dateKey, formatClock, formatDuration, MIN_ACTIVITY } from "../domain/plan";
import { displayTaskName, effectivePriorityTags } from "../domain/priority";
import { enabledActivityColors } from "./activity-tint";

export function timerOptions(root: HTMLElement, plugin: TaskTimePlugin, r: Recording) {
  const data = plugin.data;
  let limit = r.limit ?? Math.ceil((r.deadline - r.started) / 60000);
  let stopNext = !!r.stopNext;
  const hint = root.createDiv({ cls: "tasktime-timer-hint" });
  const valid = () => Number.isInteger(limit) && limit >= MIN_ACTIVITY && limit <= 1440;
  function paint() {
    const next = nextActivity(r, plugin.timerSchedule(r.day) ?? []);
    const fmt = (minute: number) => formatClock(minute, data.clockFormat);
    const deadline = timerDeadline(r.started, limit);
    const end = new Date(deadline);
    const cutoff = dateKey(end) === r.day ? fmt(end.getHours() * 60 + end.getMinutes()) : "midnight";
    const summary = next ? "Next · " + displayTaskName(next.task.name, effectivePriorityTags(data),
      !!next.task.plainBullet, enabledActivityColors(data)) + " at " + fmt(next.task.start) +
      " · " + formatDuration(next.task.start - r.start) + " from start" : "No later activities today";
    const planned = stopNext && next && next.at < deadline;
    hint.setText(summary + "\n" + (!valid() ? "Enter 10–1440 whole minutes." : planned
      ? next.task.start - r.start < MIN_ACTIVITY ? "Stops for review · Under 10 minutes" : "Saves at " + fmt(next.task.start)
      : "Stops for review at " + cutoff));
  }
  new Setting(root).setName("Maximum duration (min)").setClass("tasktime-timer-option").addText(field => {
    field.inputEl.type = "number";
    field.inputEl.min = "10";
    field.inputEl.max = "1440";
    field.inputEl.setAttribute("aria-label", "Maximum duration in minutes");
    field.setValue(String(limit)).onChange(value => { limit = Number(value); paint(); });
  });
  new Setting(root).setName("Stop at next scheduled activity").setClass("tasktime-timer-option").addToggle(toggle => {
    toggle.setValue(stopNext).onChange(value => { stopNext = value; paint(); });
  });
  paint();
  return () => {
    if (valid()) return { limit, stopNext };
    new Notice("Enter 10 to 1440 whole minutes.");
  };
}
