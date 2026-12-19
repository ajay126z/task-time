import { addDays } from "../../domain/plan";
import { Platform } from "obsidian";
import type { TaskTimeData } from "../../core/types";
import { visibleWeekDays } from "../../domain/weekly";

function deviceDayCount(data: TaskTimeData) {
  return Platform.isMobile ? data.mobileWeekDaysShown : data.weekDaysShown;
}

export function weekStep(data: TaskTimeData): number {
  const count = deviceDayCount(data);
  return count === "workweek" ? 7 : count;
}

/** Start on the configured week boundary until the user navigates to a short page. */
export function displayedWeekDays(date: string, data: TaskTimeData, pageStart?: string): string[] {
  const count = deviceDayCount(data);
  if (pageStart && count !== "workweek" && count < 7) {
    return Array.from({ length: count }, (_, index) => addDays(pageStart, index));
  }
  return visibleWeekDays(date, { weekStartsOn: data.weekStartsOn, weekDaysShown: count, weekendDays: data.weekendDays });
}
