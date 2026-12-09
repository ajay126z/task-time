import type { TaskPriority } from "../../core/types";
import type TaskTimePlugin from "../../main";
import type { ZoomPoint } from "../calendar/zoom";

/** Live adapter into view-owned transient state. Components accept only a Pick of what they need. */
export interface PlannerContext {
  readonly plugin: TaskTimePlugin;
  readonly priorityTags: Record<TaskPriority, string>;
  mode: "day" | "week" | "month";
  date: string;
  zoom: number;
  showTasks: boolean;
  hideWeekAllDay: boolean;
  weeklyTasksCollapsed: boolean;
  readonly collapsedAllDay: Set<string>;
  busy: boolean;
  dirty: boolean;
  monthListJump: boolean;
  captureSpan: { start: number; duration: number } | undefined;
  centerTimeline: boolean;
  weekScroll: number | null;
  horizontalWeekScroll: number;
  horizontalWeekTop: number;
  tlScroll: number | null;
  dayTimelineObserver: ResizeObserver | undefined;
  focusNow: boolean;
  half: 0 | 1 | null;
  dialScroll: { left: number; top: number };
  readonly contentEl: HTMLElement;
  clockRatio: number;
  weekRatio: number;
  monthRatio: number;
  render(): void;
  syncVisible(): void;
  selectDate(date: string): void;
  setZoom(value: number, point?: ZoomPoint): void;
  positionTimeline(): void;
  drawEditTools(root: HTMLElement, weekly?: boolean): void;
  focusCapture(date?: string, start?: number, duration?: number): void;
  drawAllDay(root: HTMLElement, day: string): void;
  childDisclosure(day: string, id: string): { collapsed: boolean; onChange(collapsed: boolean): void };
}
