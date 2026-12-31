import type { Activity, ActivityColor } from "../../core/types";
import { addCategoryIcon } from "../category-icon";
import { activityLegend } from "./activity-legend";
import type { WeekViewOptions } from "./week";

/** Use title words rather than tag paths or the target of an aliased wikilink. */
export function blockInitials(title: string): string {
  const clean = title.replace(/\[\[([^\]]+)\]\]/gu, (_, link: string) =>
    link.split("|")[1] ?? link.split("/").pop() ?? link).replace(/(?:^|\s)#[^\s]+/gu, " ");
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu);
  if (!words) return Array.from(clean.trim() || title.trim())[0] ?? "";
  return words.slice(0, 2).map(word => word.match(/^.\p{M}*/u)?.[0]).join("").toLocaleUpperCase();
}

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

  // Span a label across adjacent rectangles without real overlaps, leaving each button independent.
  function run(across: number) {
    const rectangle = !o.blockShape || o.blockShape === "rectangle";
    const connect = rectangle && o.connectBlocks !== false;
    let content: HTMLElement | undefined, length = 1;
    let previous: { button: HTMLElement; index: number; activity: Activity; name: string; tag?: string } | undefined;
    return (button: HTMLElement, index: number, cell: { start: number; entries: Activity[] }, until: string, activity: Activity, name: string, text: string, category?: ActivityColor) => {
      const alone = !button.classList.contains("has-lane");
      const prior = previous?.activity;
      // Chronological pieces may share a tile. Join only across a matching edge.
      const aligned = across === 1
        ? o.showDayHeaders !== false || (!button.classList.contains("is-partial") && !previous?.button.classList.contains("is-partial"))
        : index % across !== 0;
      const continuation = alone && previous && previous.index + 1 === index && prior &&
        (prior === activity || (aligned && o.connectBlocks !== false && prior.start + prior.duration === activity.start &&
          previous.name === name && previous.tag === category?.tag &&
          !!prior.plainBullet === !!activity.plainBullet && !!prior.done === !!activity.done));
      const adjacent = continuation && rectangle && aligned;
      if (connect && adjacent && previous) {
        previous.button.addClass("joins-next");
        button.addClass("joins-previous");
      }
      previous = alone ? { button, index, activity, name, tag: category?.tag } : undefined;
      const mode = o.blockLabelMode ?? "both";
      const firstVisible = index === 0 || activity.start >= cell.start;
      if (firstVisible && !continuation && mode !== "none") {
        content = button.createSpan({ cls: "tasktime-block-content" });
        const label = content.createSpan({ cls: "tasktime-block-label", text: mode === "icon" ? "" : text });
        const hasIcon = mode !== "text" && addCategoryIcon(label, category?.icon);
        if (mode === "icon") label.addClass("is-icon-only");
        const status = indicator(activity, o);
        if (!o.minimalBlocks && !hasIcon && (mode !== "icon" || !status)) label.setAttribute("data-initials", blockInitials(activity.name));
        if (status) {
          // Keep the badge in the first tile even when its title spans a whole run.
          if (mode === "icon" && hasIcon) {
            label.addClass("has-status-badge");
            content.createSpan({ cls: "tasktime-block-badge", text: status, attr: { "aria-hidden": "true" } });
          } else label.setAttribute("data-status", status);
        }
        length = 1;
      } else if (content && adjacent) {
        // Include the last tile only up to the booked minute. Day's hourly layout
        // fills left-to-right within a single column, so its label stays in row one.
        content.style.setProperty("--tt-run", String(++length));
        content.style.setProperty("--tt-run-end", until);
      } else content = undefined;
      if (!alone || !rectangle || mode === "icon" || (across === 1 && o.showDayHeaders === false)) content = undefined;
    };
  }
  return { track, run };
}
