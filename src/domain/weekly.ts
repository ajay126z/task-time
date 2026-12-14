import type { TaskTimeData } from "../core/types";
import { addDays, parseKey } from "./plan";
export function weekStart(key: string, first = 1): string {
  return addDays(key, -((parseKey(key).getDay() - first + 7) % 7));
}
export function weekDays(key: string, first = 1): string[] {
  const start = weekStart(key, first);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function isWeekend(date: string): boolean {
  const day = parseKey(date).getDay();
  return day === 0 || day === 6;
}

/** Filter the display only. Weekly notes and move validation retain the full week. */
export function visibleWeekDays(date: string, settings: Pick<TaskTimeData, "weekStartsOn" | "weekDaysShown">): string[] {
  const days = weekDays(date, settings.weekStartsOn);
  return settings.weekDaysShown === "workweek"
    ? days.filter(day => !isWeekend(day))
    : days.slice(0, settings.weekDaysShown);
}

/** Week 1 contains January 4; boundaries follow the configured first weekday. */
export function weekNumber(date: string, first = 1): { year: number; week: number } {
  const start = weekStart(date, first);
  const year = parseKey(addDays(start, 3)).getFullYear();
  const firstStart = weekStart(`${year}-01-04`, first);
  const utc = (key: string) => { const d = parseKey(key); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
  return { year, week: 1 + Math.round((utc(start) - utc(firstStart)) / (7 * 86400000)) };
}

export const weeklyKey = (start: string) => `weekly:${start}`;
export const isWeeklyKey = (key: string) => key.startsWith("weekly:");
export const endpointDate = (key: string) => isWeeklyKey(key) ? key.slice(7) : key;
