import { weekBreakdown, type cycleStats } from "../../domain/cycle";
import { formatDuration } from "../../domain/plan";
import type { PlannerContext } from "./context";
import type { CycleDisplay } from "./cycle";
import { changeLabel, shareLabel } from "./cycle-panel";

type Stats = ReturnType<typeof cycleStats>;
const hours = (minutes: number) => formatDuration(minutes).replace("hr", "h");

export function drawWeekLegend(root: HTMLElement, stats: Stats, display: CycleDisplay, context: PlannerContext) {
  if (!stats.allocation.length) {
    root.createDiv({ cls: "tasktime-cycle-caption", text: "No scheduled time in this cycle’s counted hours." });
    return;
  }
  const legend = root.createDiv({ cls: "tasktime-week-legend", attr: { role: "group", "aria-label": "Filter daily and weekly hours by category" } });
  for (const [index, item] of stats.allocation.entries()) {
    const button = legend.createEl("button", { cls: "tasktime-cycle-category", text: item.name, attr: {
      "aria-pressed": String(display.category === item.tag), "data-tt-nav": "week-legend-" + index,
    } });
    if (item.color) button.style.setProperty("--tt-tint", item.color);
    button.onclick = () => {
      display.category = display.category === item.tag ? undefined : item.tag;
      context.render();
    };
  }
}

export function drawWeekBar(grid: HTMLElement, stats: Stats, days: string[], previous: string[], range: string,
  tag: string | undefined, selected: boolean, weekButton?: HTMLElement) {
  const { items, scheduled, available, change } = weekBreakdown(stats, days, previous);
  const delta = changeLabel(change);
  const active = stats.allocation.find(item => item.tag === tag);
  const minutes = active ? items.find(item => item.tag === tag)?.minutes ?? 0 : scheduled;
  const share = !scheduled ? "—" : minutes ? shareLabel(minutes, scheduled) : "0%";
  const description = items.filter(item => item.tag !== tag).map(item => item.name + " " + hours(item.minutes) + " (" + shareLabel(item.minutes, scheduled) + ")");
  const label = [range, ...(active ? [active.name + " " + hours(minutes) + " · " + share] : []), hours(scheduled) + " scheduled", hours(available) + " available",
    change === undefined ? "No comparable week" : delta + " vs previous week", ...description].join(" · ");
  const button = grid.createEl("button", { cls: "tasktime-week-summary", attr: {
    "aria-label": (selected ? "Close" : "Show") + " week details · " + label, title: label,
    "aria-expanded": String(selected), "data-tt-nav": "week-summary-" + days[0],
  } });
  const bar = button.createSpan({ cls: "tasktime-cycle-mix" });
  const value = (weekButton ?? button).createSpan({ cls: "tasktime-week-value" });
  if (weekButton) {
    const detail = active ? active.name + " " + hours(minutes) + " · " + share : hours(minutes);
    weekButton.setAttribute("aria-label", weekButton.getAttribute("aria-label") + " · " + detail);
  }
  if (active) {
    if (active.color) button.style.setProperty("--tt-tint", active.color);
    const fill = bar.createSpan();
    fill.style.setProperty("--tt-weight", String(minutes));
    bar.createSpan({ cls: "is-remainder" }).style.setProperty("--tt-weight", String(scheduled - minutes));
    value.createSpan({ text: hours(minutes) });
    value.createSpan({ text: share });
  } else {
    for (const item of items) {
      const part = bar.createSpan();
      part.style.setProperty("--tt-weight", String(item.minutes));
      if (item.color) part.style.setProperty("--tt-tint", item.color);
    }
    value.createSpan({ text: hours(scheduled) });
  }
  return button;
}
