import type { Activity } from "../core/types";
/** Plain text shared by native clock and timeline hover tooltips. */
export function taskDetails(task: Activity, range: string): string {
  return [task.name, range, task.done ? "Completed" : "Not completed", ...(task.children ?? []).map(item =>
    `${"  ".repeat(item.depth)}${item.checked === undefined ? "•" : item.checked ? "☑" : "☐"} ${item.text}`)].join("\n");
}
