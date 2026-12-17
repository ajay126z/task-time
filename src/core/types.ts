import type { ChildItem } from "../notes/children";
export type TimedTaskFormat = "checkbox" | "bullet";
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type BlockDuration = 10 | 15 | 30 | 60;
export type GridInterval = 10 | 15 | 30 | 60;
export type TaskPriority = "low" | "medium" | "high";
/** In-memory projection of a timed Markdown entry; never serialized. */
export interface Activity {
  id: string;
  name: string;
  start: number;
  duration: number;
  done?: boolean;
  plainBullet?: boolean;
  allDay?: boolean;
  children?: ChildItem[];
}
export type Slot = Activity & { empty?: boolean };
/** The only values written to data.json. */
export interface TaskTimeData {
  schemaVersion: number;
  desktopViewOptions: "auto" | "buttons" | "menu";
  gridInterval: GridInterval;
  timeBlocksEnabled: boolean;
  hideTimeBlocks: Record<"day" | "week" | "month", boolean>;
  excludeMonthBlockWeekends: boolean;
  timeBlocksFollowTimer: boolean;
  daySlicesEnabled: boolean;
  daySliceSchedule: string;
  blockDurations: Record<"day" | "week" | "month", BlockDuration | 0>;
  gridLightVisibility: number;
  gridDarkVisibility: number;
  showDayTasks: boolean;
  showWeekTasks: boolean;
  hideDayAllDay: boolean;
  hideWeekAllDay: boolean;
  hideWeeklyNoteTasks: boolean;
  continuousMonthAgenda: boolean;
  showMonthWeeks: boolean;
  showDayTimeline: boolean;
  enableWeekHorizontal: boolean;
  weeklyTasksEnabled: boolean;
  weeklyNoteSource: "periodic" | "journals";
  weeklyJournalName: string;
  weeklyTaskHeading: string;
  weeklyHeadingLevel: HeadingLevel;
  weeklyHeadingSeparator: boolean;
  weekStartsOn: number;
  weekDaysShown: 1 | 2 | 3 | 4 | 5 | 6 | 7 | "workweek";
  mobileWeekDaysShown: TaskTimeData["weekDaysShown"];
  shadeWeekends: boolean;
  dayHoursEnabled: boolean;
  hideOutsideHours: boolean;
  startHour: number;
  endHour: number;
  dayLayout: "circle" | "vertical";
  weekLayout: "vertical" | "horizontal" | "list";
  prioritiesEnabled: boolean;
  priorityTags: Record<TaskPriority, string>;
  noteSource: "daily" | "journals";
  journalName: string;
  ringHours: 12 | 24;
  clockFormat: "24h" | "12h";
  timedTaskFormat: TimedTaskFormat | "mixed";
  noteHeading: string;
  dailyHeadingLevel: HeadingLevel;
  dailyHeadingSeparator: boolean;
}
