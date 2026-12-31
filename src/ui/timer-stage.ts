import { setIcon } from "obsidian";
import type TaskTimePlugin from "../main";
import { activityColor, categoryLabel, categoryParts } from "../domain/activity-colors";
import { nextActivity, type Recording } from "../domain/activity-timer";
import { dateKey, formatClock, formatDuration } from "../domain/plan";
import { displayTaskName, effectivePriorityTags } from "../domain/priority";
import { enabledActivityColors } from "./activity-tint";
import { addCategoryIcon } from "./category-icon";

/** Only the progress and timing text change during a tick. Keep controls and focus intact. */
export function timerStage(root: HTMLElement, plugin: TaskTimePlugin, r: Recording) {
  const data = plugin.data;
  const colors = enabledActivityColors(data);
  const category = activityColor(r.name, colors ?? []);
  const title = categoryParts(r.name, colors).name || (category && categoryLabel(category)) || r.name;
  const label = displayTaskName(title, effectivePriorityTags(data), r.event);
  const stage = root.createDiv({ cls: "tasktime-timer-stage" });
  if (category) stage.style.setProperty("--tt-ring-color", category.color);
  const identity = stage.createDiv({ cls: "tasktime-timer-identity" });
  const tag = identity.createDiv({ cls: "tasktime-timer-tag" });
  if (!addCategoryIcon(tag, category?.icon)) {
    setIcon(tag.createSpan(), r.event ? "calendar" : "check-square");
  }
  tag.createSpan({ text: category && categoryLabel(category).toLowerCase() !== label.toLowerCase()
    ? categoryLabel(category) : r.event ? "Event" : "Task" });
  identity.createEl("h2", { text: label });
  const ring = stage.createDiv({ cls: "tasktime-focus-ring tasktime-timer-ring" });
  ring.createSpan({ cls: "tasktime-timer-caption", text: "Elapsed" });
  const clock = ring.createDiv({ attr: { role: "timer", tabindex: "-1", "aria-label": "Elapsed time" } });
  const left = ring.createSpan({ cls: "tasktime-timer-left" });
  const times = stage.createDiv({ cls: "tasktime-timer-times" });
  const fmt = (minute: number) => formatClock(minute, data.clockFormat);
  const start = times.createDiv();
  start.createSpan({ text: "Started" });
  start.createEl("strong", { text: fmt(r.start) });
  setIcon(times.createSpan(), "arrow-right");
  const end = times.createDiv();
  end.createSpan({ text: "Auto-stop" });
  const stop = end.createEl("strong");
  const upcoming = stage.createDiv({ cls: "tasktime-timer-next" });
  let previous = "";
  const update = (now: number) => {
    const next = nextActivity(r, plugin.timerSchedule(r.day) ?? []);
    const cutoff = Math.min(r.deadline, r.stopNext && next ? next.at : Infinity);
    const fraction = Math.max(0, Math.min(1, (now - r.started) / (cutoff - r.started)));
    ring.style.setProperty("--tt-elapsed", (fraction * 100).toFixed(3) + "%");
    const mins = Math.max(0, Math.ceil((cutoff - now) / 60000));
    const key = [mins, cutoff, next?.task.start, next?.task.name].join("/");
    if (key === previous) return;
    previous = key;
    left.setText(formatDuration(mins) + " left");
    const date = new Date(cutoff);
    stop.setText(dateKey(date) !== r.day ? "Midnight" : fmt(date.getHours() * 60 + date.getMinutes()));
    upcoming.hidden = !next;
    if (next) upcoming.setText("Next · " + displayTaskName(next.task.name, effectivePriorityTags(data),
      !!next.task.plainBullet, colors) + " at " + fmt(next.task.start));
  };
  update(Date.now());
  return { clock, update };
}
