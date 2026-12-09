import type { TaskPriority, TaskTimeData } from "../core/types";
export const DEFAULT_PRIORITY_TAGS = { high: "#priority/high", medium: "#priority/medium", low: "#priority/low" };
export function priorityFromTags(title: string, tags: Record<TaskPriority, string>): TaskPriority | undefined {
  const words = new Set(title.split(/\s+/));
  return (["high", "medium", "low"] as const).find((priority) => tags[priority] && words.has(tags[priority]));
}
export function withPriority(title: string, priority: TaskPriority | "", tags: Record<TaskPriority, string>): string {
  const configured = new Set(Object.values(tags).filter(Boolean));
  const clean = title.split(/\s+/).filter((word) => !configured.has(word)).join(" ").trim();
  return priority && tags[priority] ? `${clean} ${tags[priority]}` : clean;
}

/** Suppress only configured priority tags in labels; the source text remains intact. */
export function displayTaskName(title: string, tags?: Record<TaskPriority, string>): string {
  if (!tags) return title;
  const configured = new Set(Object.values(tags).filter(Boolean));
  const name = title.split(/\s+/).filter((word) => !configured.has(word)).join(" ").trim();
  return name || title;
}

const NO_PRIORITY_TAGS: Record<TaskPriority, string> = { high: "", medium: "", low: "" };
/** Configuration affects presentation only; never remove tags from note text. */
export function effectivePriorityTags(settings: Pick<TaskTimeData, "prioritiesEnabled" | "priorityTags">): Record<TaskPriority, string> {
  return settings.prioritiesEnabled ? settings.priorityTags : NO_PRIORITY_TAGS;
}
