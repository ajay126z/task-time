import type { Activity } from "../../core/types";
import { addCategoryIcon } from "../category-icon";
import { activityLegend } from "./activity-legend";
import type { WeekViewOptions } from "./week";

function indicator(activity: Activity, options: WeekViewOptions) {
  if (activity.plainBullet) return options.showBlockEventDiamond ? "◆" : "";
  switch (options.blockTaskStatus) {
    case "checkbox": return activity.done ? "☑" : "☐";
    case "dot": return activity.done ? "●" : "○";
    case "none": return "";
    default: return activity.done ? "✓" : "";
  }
}

/** Attach the legend before measuring the grid so it shares the pane with the time axis. */
export function blockAppearance(wrap: HTMLElement, o: WeekViewOptions, from: number, to: number) {
  const trackActivity = activityLegend(wrap, o.days, o.plans, o.activityColors, from, to, o.blockHighlight, o.showActivityLegend);
  function track(button: HTMLElement, activity?: Activity) {
    const rule = trackActivity(button, activity);
    if (rule) button.style.setProperty("--tt-tint", rule.color);
    if (activity?.done && !activity.plainBullet) {
      button.addClass("is-block-done");
      if (o.softenCompletedBlocks !== false) button.addClass("is-block-softened");
    }
    return rule;
  }

  // Span a label across adjacent single-entry rectangles, leaving each button independent.
  function run(across: number, single: boolean) {
    let label: HTMLElement | undefined, previous: HTMLElement | undefined;
    let last = -2, key = "", length = 1;
    return (button: HTMLElement, index: number, alone: boolean, continuation: boolean, identity: string, activity: Activity, text: string, icon?: string) => {
      const rectangle = !o.blockShape || o.blockShape === "rectangle";
      const adjacent = continuation && alone && last + 1 === index && identity === key && (!single || index % across !== 0);
      if (adjacent && previous && rectangle) {
        previous.classList.add("joins-next");
        button.classList.add("joins-previous");
      }
      previous = alone && rectangle ? button : undefined;
      const mode = o.blockLabelMode ?? "both";
      if (!continuation && mode !== "none") {
        label = button.createSpan({ cls: "tasktime-block-label", text: mode === "icon" ? "" : text });
        const hasIcon = mode !== "text" && addCategoryIcon(label, icon);
        if (mode === "icon") label.addClass("is-icon-only");
        const status = indicator(activity, o);
        if (status) {
          // Keep the badge in the first tile even when its title spans a whole run.
          if (mode === "icon" && hasIcon) {
            label.addClass("has-status-badge");
            button.createSpan({ cls: "tasktime-block-badge", text: status, attr: { "aria-hidden": "true" } });
          } else label.setAttribute("data-status", status);
        }
        length = 1;
      } else if (label && adjacent) {
        label.style.setProperty("--tt-run", String(++length));
      } else label = undefined;
      if (!alone || !rectangle) label = undefined;
      last = index;
      key = identity;
    };
  }
  return { track, run };
}
