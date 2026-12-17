import type { Activity } from "../core/types";
export function completionCounts(tasks: readonly Activity[]) {
  const checkboxes = tasks.filter(task => !task.plainBullet);
  return { done: checkboxes.filter(task => task.done).length, total: checkboxes.length };
}

export function completionLabel(task: Activity) {
  return task.plainBullet ? "" : task.done ? "Completed" : "Not completed";
}

/** Plain text shared by native clock and timeline hover tooltips. */
export function taskDetails(task: Activity, range: string): string {
  return [task.name, range, completionLabel(task), ...(task.children ?? []).map(item =>
    `${"  ".repeat(item.depth)}${item.checked === undefined ? "•" : item.checked ? "☑" : "☐"} ${item.text}`)].filter(Boolean).join("\n");
}
