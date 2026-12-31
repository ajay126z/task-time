import { timerLabels } from "./timer-labels";
import { Notice, Setting } from "obsidian";
import type TaskTimePlugin from "../main";
import { nextActivity, timerDeadline, timerStart, timerStartError, type Recording } from "../domain/activity-timer";
import { dateKey, formatClock, formatDuration, MIN_ACTIVITY, toMinutes, toTime } from "../domain/plan";
import { displayTaskName, effectivePriorityTags } from "../domain/priority";
import { enabledActivityColors } from "./activity-tint";

export function timerOptions(root: HTMLElement, plugin: TaskTimePlugin, initial: Recording, editStart = false) {
  let minute = initial.start;
  if (editStart) {
    const start = new Setting(root).setName("Start time").setClass("tasktime-timer-option");
    start.addText(field => {
      field.inputEl.type = "time";
      field.inputEl.setAttribute("aria-label", "Start time");
      field.setValue(toTime(minute)).onChange(value => { minute = toMinutes(value); paint(); });
      const setStart = (value: number) => {
        minute = value;
        field.setValue(toTime(value));
        paint();
      };
      const scheduled = initial.scheduled?.start ?? initial.start;
      start.controlEl.addClass("tasktime-start-controls");
      // Presets are repeatable, even when switching back immediately.
      start.addButton(button => {
        button.setButtonText("Activity start").setTooltip("Restore " + formatClock(scheduled, plugin.data.clockFormat));
        button.buttonEl.onclick = () => setStart(scheduled);
      });
      start.addButton(button => {
        button.setButtonText("Now");
        button.buttonEl.onclick = () => setStart(timerStart(new Date()).start);
      });
    });
  }
  const data = plugin.data;
  let limit = initial.limit ?? Math.ceil((initial.deadline - initial.started) / 60000);
  let stopNext = !!initial.stopNext;
  const hint = root.createDiv({ cls: "tasktime-timer-hint" });
  const valid = () => Number.isInteger(limit) && limit >= MIN_ACTIVITY && limit <= 1440;
  function paint() {
    const now = new Date();
    const actual = editStart ? timerStart(now, minute) : initial;
    const r = { ...initial, start: actual.start, started: actual.started, deadline: timerDeadline(actual.started, limit) };
    const plan = plugin.timerSchedule(r.day) ?? [];
    const error = !valid() ? "Enter 10–1440 whole minutes." : editStart ? timerStartError(r, plan, now) : undefined;
    if (error) { hint.setText(error); return error; }
    const next = nextActivity(r, plan);
    const fmt = (minute: number) => formatClock(minute, data.clockFormat);
    const deadline = r.deadline;
    const end = new Date(deadline);
    const cutoff = dateKey(end) === r.day ? fmt(end.getHours() * 60 + end.getMinutes()) : "midnight";
    const summary = next ? "Next · " + displayTaskName(next.task.name, effectivePriorityTags(data),
      !!next.task.plainBullet, enabledActivityColors(data)) + " at " + fmt(next.task.start) +
      " · " + formatDuration(next.task.start - r.start) + " from start" : "No later activities today";
    const planned = stopNext && next && next.at < deadline;
    const elapsed = Math.floor((now.getTime() - r.started) / 60000);
    const progress = editStart && elapsed > 0 ? formatDuration(elapsed) + " elapsed · " : "";
    hint.setText(progress + summary + "\n" + (planned
      ? next.task.start - r.start < MIN_ACTIVITY ? "Stops for review · Under 10 minutes" : "Saves at " + fmt(next.task.start)
      : "Stops for review at " + cutoff));
  }
  new Setting(root).setName(timerLabels.maximum).setClass("tasktime-timer-option").addText(field => {
    field.inputEl.type = "number";
    field.inputEl.min = "10";
    field.inputEl.max = "1440";
    field.inputEl.setAttribute("aria-label", "Maximum duration (min)");
    field.setValue(String(limit)).onChange(value => { limit = Number(value); paint(); });
  });
  new Setting(root).setName(timerLabels.stopNext).setClass("tasktime-timer-option").addToggle(toggle => {
    toggle.setValue(stopNext).onChange(value => { stopNext = value; paint(); });
  });
  paint();
  return () => {
    const error = paint();
    if (error) { new Notice(error); return; }
    return { limit, stopNext, ...(editStart ? { minute } : {}) };
  };
}
