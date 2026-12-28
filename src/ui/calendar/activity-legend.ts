import { addCategoryIcon } from "../category-icon";
import type { Activity, ActivityColor } from "../../core/types";
import { activitySummary, categoryLabel } from "../../domain/activity-colors";
import { formatDuration } from "../../domain/plan";

export interface ActivityHighlight { tag?: string }

/** One legend per calendar. A WeakMap lets the clock redraw paths without retaining old arcs. */
export function activityLegend(root: HTMLElement, days: string[], plans: Record<string, Activity[]>,
  rules: ActivityColor[] | undefined, from: number, to: number, selection: ActivityHighlight = {}, show = true) {
  if (!rules?.length) {
    selection.tag = undefined;
    return () => undefined;
  }
  const summary = activitySummary(days, plans, rules, from, to);
  const chips = new Map<string, HTMLElement>();
  const tags = new WeakMap<Element, string | undefined>();
  function update(el: Element) {
    el.classList.toggle("is-muted-activity", !!selection.tag && selection.tag !== tags.get(el));
  }
  if (show && summary.totals.size) {
    const legend = root.createDiv({ cls: "tasktime-activity-legend", attr: { role: "group", "aria-label": "Highlight an activity" } });
    for (const rule of rules) {
      const { tag, color } = rule;
      const minutes = summary.totals.get(tag);
      if (!minutes) continue;
      const name = categoryLabel(rule);
      const duration = formatDuration(minutes);
      const chip = legend.createEl("button", { attr: { title: tag + " · " + duration, "aria-label": name + " · " + duration } });
      addCategoryIcon(chip, rule.icon);
      chip.createSpan({ cls: "tasktime-legend-name", text: name });
      chip.createSpan({ cls: "tasktime-legend-time", text: " · " + duration });
      chip.style.setProperty("--tt-tint", color);
      chip.setAttribute("aria-pressed", String(selection.tag === tag));
      chip.onclick = () => {
        selection.tag = selection.tag === tag ? undefined : tag;
        for (const [key, button] of chips) button.setAttribute("aria-pressed", String(key === selection.tag));
        root.querySelectorAll(".tasktime-highlightable").forEach(update);
      };
      chips.set(tag, chip);
    }
  }
  if (selection.tag && !chips.has(selection.tag)) selection.tag = undefined;
  return (el: HTMLElement | SVGElement, activity?: Activity) => {
    const rule = activity && summary.colors.get(activity);
    if (chips.size) {
      tags.set(el, rule?.tag);
      el.classList.add("tasktime-highlightable");
      update(el);
    }
    return rule;
  };
}
export type TrackActivity = ReturnType<typeof activityLegend>;
