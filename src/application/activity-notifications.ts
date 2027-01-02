import type { App, TFile } from "obsidian";
import type { Activity, TaskTimeData } from "../core/types";
import { addDays, dateKey, formatClock } from "../domain/plan";

export interface ScheduledEntry { day: string; task: Activity; file: TFile | null }
type Preferences = Pick<TaskTimeData, "notifyAtStart" | "notifyAtEnd" | "notificationType" | "clockFormat">;
const minute = 60000;
const key = "tasktime:last-notification-minute";

export function notificationLabel({ day, task }: ScheduledEntry, now: Date, settings: Preferences) {
  if (task.allDay || task.done || task.duration <= 0) return;
  if (settings.notificationType === (task.plainBullet ? "tasks" : "events")) return;
  const today = dateKey(now);
  const end = task.start + task.duration;
  const time = now.getHours() * 60 + now.getMinutes();
  const starts = settings.notifyAtStart && day === today && task.start === time;
  const ends = settings.notifyAtEnd && end % 1440 === time && (end >= 1440 ? addDays(day, 1) : day) === today;
  if (!starts && !ends) return;
  const clock = (value: number) => formatClock(value, settings.clockFormat);
  return (starts ? "Starting" : "Ending") + " · " + task.name + " · " + clock(task.start) + " – " + clock(end);
}

/** Read the live schedule at each future minute boundary. No stale per-entry timers or catch-up queue. */
export class ActivityNotifications {
  private timer?: number;
  private generation = 0;
  constructor(private app: Pick<App, "loadLocalStorage" | "saveLocalStorage">,
    private settings: () => Preferences, private read: (days: string[]) => Promise<ScheduledEntry[]>,
    private show: (entry: ScheduledEntry, label: string) => void) {}

  stop() {
    this.generation++;
    if (this.timer !== undefined) window.clearTimeout(this.timer);
    this.timer = undefined;
  }

  configure() {
    const { notifyAtStart, notifyAtEnd } = this.settings();
    if (!notifyAtStart && !notifyAtEnd) return this.stop();
    if (this.timer !== undefined) return;
    const target = (Math.floor(Date.now() / minute) + 1) * minute;
    const generation = this.generation;
    this.timer = window.setTimeout(() => {
      this.timer = undefined;
      this.configure();
      void this.check(target, generation).catch(error => console.warn("TaskTime could not check activity notifications", error));
    }, target - Date.now());
  }

  private async check(target: number, generation: number) {
    const current = () => generation === this.generation && Date.now() >= target && Date.now() - target < 5000;
    if (!current() || this.app.loadLocalStorage(key) === target) return;
    const now = new Date(target), today = dateKey(now);
    const entries = await this.read(this.settings().notifyAtEnd ? [today, addDays(today, -1)] : [today]);
    if (!current()) return;
    let notified = false;
    for (const entry of entries) {
      const label = notificationLabel(entry, now, this.settings());
      if (!label) continue;
      if (!notified) this.app.saveLocalStorage(key, target);
      notified = true;
      this.show(entry, label);
    }
  }
}
