import type { ActivityColor, TaskTimeData } from "../core/types";
import { activityColor } from "../domain/activity-colors";

export function enabledActivityColors(data: Pick<TaskTimeData, "activityColorsEnabled" | "activityColors">) {
  return data.activityColorsEnabled ? data.activityColors : undefined;
}

/** Apply to freshly rendered entries only. Keep theme colors for unmatched titles. */
export function tintActivity(el: HTMLElement | SVGElement, title: string, rules?: ActivityColor[]) {
  if (!rules?.length) return;
  const match = activityColor(title, rules);
  if (!match) return;
  el.classList.add("tasktime-tinted");
  el.style.setProperty("--tt-tint", match.color);
  return match.color;
}
