import type { TaskPriority } from "../../core/types";
import type TaskTimePlugin from "../../main";
import type { ZoomPoint } from "../calendar/zoom";

/** Live adapter into view-owned transient state. Components accept only a Pick of what they need. */
export interface PlannerContext {
  readonly plugin: TaskTimePlugin;
  readonly screen?: { readonly active: boolean; toggle(): void };
  readonly priorityTags: Record<TaskPriority, string>;
  mode: "day" | "week" | "month";
  date: string;
  readonly displayedDays: string[];
  zoom: number;
  minimalBlocks: boolean;
  showTasks: boolean;
  hideAllDay: boolean;
  weeklyTasksCollapsed: boolean;
  expandedAllDay?: string;
  readonly collapsedAllDay: Set<string>;
  busy: boolean;
  dirty: boolean;
  monthListJump: boolean;
  captureSpan: { start: number; duration: number } | undefined;
  centerTimeline: boolean;
  readonly brush: import("../../domain/block-paint").Brush;
  readonly clockActivities?: import("../calendar/activity-legend").TrackActivity;
  readonly blockHighlight: { tag?: string };
  weekScroll: number | null;
  horizontalWeekScroll: number | null;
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
  previewCapture(date: string, start: number, duration: number): () => void;
  focusCapture(date?: string, start?: number, duration?: number, plainBullet?: boolean, name?: string): void;
  drawAllDay(root: HTMLElement, day: string, variant?: "count" | "drawer"): void;
  childDisclosure(day: string, id: string): { collapsed: boolean; onChange(collapsed: boolean): void };
}
