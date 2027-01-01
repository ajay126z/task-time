import { compactHours, mobileUI, revealFilter } from "../mobile";
import { groupMinutes, legendBranch } from "../../domain/category-groups";
import { weekBreakdown, type cycleStats } from "../../domain/cycle";
import { formatDuration } from "../../domain/plan";
import type { PlannerContext } from "./context";
import type { CycleDisplay } from "./cycle";
import { changeLabel, shareLabel } from "./cycle-panel";

type Stats = ReturnType<typeof cycleStats>;
const hours = (minutes: number) => formatDuration(minutes).replace("hr", "h");

export function drawWeekLegend(root: HTMLElement, stats: Stats, display: CycleDisplay, context: PlannerContext) {
  if (!stats.groups.length) {
    root.createDiv({ cls: "tasktime-cycle-caption", text: "No scheduled time in this cycle’s counted hours." });
    return;
  }
  const legend = root.createDiv({ cls: "tasktime-week-legend", attr: { role: "group", "aria-label": "Filter daily and weekly hours by category" } });
  const branch = legendBranch(stats.groups, display.category);
  if (display.category !== undefined) {
    const clear = legend.createEl("button", { cls: "tasktime-all-categories", text: "← All",
      attr: { "aria-label": "All categories", "data-tt-nav": "week-legend-clear" } });
    clear.onclick = () => { display.category = undefined; context.render(); };
  }
  const ancestor = stats.filters.find(item => branch && item.children.includes(branch));
  if (ancestor) {
    const up = legend.createEl("button", { cls: "tasktime-legend-up", text: "← " + ancestor.name });
    up.onclick = () => { display.category = ancestor.tag; context.render(); };
  }
  for (const item of branch ? [branch, ...branch.children] : stats.groups) {
    const index = stats.filters.indexOf(item);
    const button = legend.createEl("button", { cls: "tasktime-cycle-category", text: item.name, attr: {
      "aria-pressed": String(display.category === item.tag), "data-tt-nav": "week-legend-" + index,
    } });
    if (item.children.length) {
      button.setAttribute("aria-expanded", String(branch === item));
      const count = item.children.filter(child => child.tag !== item.tag.slice(0, -2)).length;
      if (branch !== item && count) button.createSpan({ cls: "tasktime-branch-count", text: "+" + count,
        attr: { title: "Show subcategories" } });
    }
    if (item.color) button.style.setProperty("--tt-tint", item.color);
    button.onclick = () => {
      display.category = display.category === item.tag ? undefined : item.tag;
      context.render();
    };
  }
  revealFilter(legend);
}

export function drawWeekBar(grid: HTMLElement, stats: Stats, days: string[], previous: string[], range: string,
  tag: string | undefined, selected: boolean, weekButton?: HTMLElement) {
  const { items, scheduled, available, change } = weekBreakdown(stats, days, previous);
  const delta = changeLabel(change);
  const active = stats.filters.find(item => item.tag === tag);
  const amounts = new Map(items.map(item => [item.tag, item.minutes]));
  const grouped = stats.groups.map(item => ({ ...item, minutes: groupMinutes(item, amounts) })).filter(item => item.minutes);
  const minutes = active ? groupMinutes(active, amounts) : scheduled;
  const share = !scheduled ? "—" : minutes ? shareLabel(minutes, scheduled) : "0%";
  const description = active?.children.length
    ? active.children.flatMap(child => {
      const value = groupMinutes(child, amounts);
      return value ? [child.name + " " + hours(value) + " (" + shareLabel(value, minutes) + " of " + active.name + ")"] : [];
    })
    : grouped.filter(item => item.tag !== tag).map(item => item.name + " " + hours(item.minutes) + " (" + shareLabel(item.minutes, scheduled) + ")");
  const label = [range, ...(active ? [active.name + " " + hours(minutes) + " · " + share] : []), hours(scheduled) + " scheduled", hours(available) + " available",
    change === undefined ? "No comparable week" : delta + " vs previous week", ...description].join(" · ");
  const button = grid.createEl("button", { cls: "tasktime-week-summary", attr: {
    "aria-label": (selected ? "Close" : "Show") + " week details · " + label, title: label,
    "aria-expanded": String(selected), "data-tt-nav": "week-summary-" + days[0],
  } });
  const bar = button.createSpan({ cls: "tasktime-cycle-mix" });
  const value = (weekButton ?? button).createSpan({ cls: "tasktime-week-value" });
  const time = active ? minutes : scheduled;
  if (mobileUI(grid.ownerDocument)) value.createSpan({ text: compactHours(time) });
  else {
    const label = value.createSpan();
    label.createSpan({ cls: "tasktime-full-time", text: hours(time) });
    label.createSpan({ cls: "tasktime-short-time", text: compactHours(time) });
  }
  if (weekButton) {
    const detail = active ? active.name + " " + hours(minutes) + " · " + share : hours(minutes);
    weekButton.setAttribute("aria-label", weekButton.getAttribute("aria-label") + " · " + detail);
  }
  if (active) {
    if (active.color) button.style.setProperty("--tt-tint", active.color);
    for (const part of active.children.length ? active.children : [active]) {
      const value = groupMinutes(part, amounts);
      if (!value) continue;
      const fill = bar.createSpan();
      fill.style.setProperty("--tt-weight", String(value));
      if (part.color) fill.style.setProperty("--tt-tint", part.color);
      fill.title = part.name + " · " + hours(value);
    }
    bar.createSpan({ cls: "is-remainder" }).style.setProperty("--tt-weight", String(scheduled - minutes));
    value.createSpan({ text: share });
  } else {
    for (const item of grouped) {
      const part = bar.createSpan();
      part.style.setProperty("--tt-weight", String(item.minutes));
      if (item.color) part.style.setProperty("--tt-tint", item.color);
    }
  }
  return button;
}
