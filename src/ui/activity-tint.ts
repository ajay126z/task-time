import { mobileUI } from "./mobile";
import type { ActivityColor, TaskTimeData } from "../core/types";
import { activityColor, visibleCategories } from "../domain/activity-colors";

export function legendKey(doc: Document | undefined) {
  return mobileUI(doc) ? "showMobileActivityLegend" : "showActivityLegend";
}

export function enabledActivityColors(data: Pick<TaskTimeData, "activityColorsEnabled" | "activityColors">) {
  return data.activityColorsEnabled ? visibleCategories(data) : undefined;
}

/** Apply to freshly rendered entries only. Keep theme colors for unmatched titles. */
export function tintActivity(el: HTMLElement | SVGElement, title: string, rules?: ActivityColor[]) {
  if (!rules?.length) return;
  const match = activityColor(title, rules);
  el.setAttribute("data-tt-category", match?.tag ?? "");
  return applyActivityTint(el, match);
}

export function applyActivityTint(el: HTMLElement | SVGElement, match?: ActivityColor) {
  if (!match) return;
  el.classList.add("tasktime-tinted");
  el.style.setProperty("--tt-tint", match.color);
  return match.color;
}
