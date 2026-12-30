import { weekBreakdown, type cycleStats } from "../../domain/cycle";
import { formatDuration } from "../../domain/plan";
import type { PlannerContext } from "./context";
import type { CycleDisplay } from "./cycle";
import { shareLabel } from "./cycle-panel";

type Stats = ReturnType<typeof cycleStats>;
const hours = (minutes: number) => formatDuration(minutes).replace("hr", "h");

export function drawWeekLegend(root: HTMLElement, stats: Stats, display: CycleDisplay, context: PlannerContext) {
  root.createDiv({ cls: "tasktime-cycle-caption", text: "Select a category to highlight it across weeks. Change compares scheduled hours with the previous full week." });
  if (!stats.allocation.length) return;
  const legend = root.createDiv({ cls: "tasktime-week-legend", attr: { role: "group", "aria-label": "Highlight a category across weeks" } });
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
  tag: string | undefined, selected: boolean) {
  const { items, scheduled, available, change } = weekBreakdown(stats, days, previous);
  const delta = change === undefined ? "—" : change === "new" ? "New"
    : (change > 0 ? "+" : "") + change + "%";
  const description = items.map(item => item.name + " " + hours(item.minutes) + " (" + shareLabel(item.minutes, scheduled) + ")");
  const label = [range, hours(scheduled) + " scheduled", hours(available) + " available",
    change === undefined ? "No comparable week" : delta + " vs previous week", ...description].join(" · ");
  const button = grid.createEl("button", { cls: "tasktime-week-summary", attr: {
    "aria-label": (selected ? "Close" : "Show") + " week details · " + label, title: label,
    "aria-expanded": String(selected), "data-tt-nav": "week-summary-" + days[0],
  } });
  const bar = button.createSpan({ cls: "tasktime-cycle-mix" });
  for (const item of items) {
    const part = bar.createSpan();
    part.style.setProperty("--tt-weight", String(item.minutes));
    if (item.color) part.style.setProperty("--tt-tint", item.color);
    if (tag !== undefined && tag !== item.tag) part.addClass("is-muted");
  }
  button.createSpan({ text: hours(scheduled) + " scheduled" });
  button.createSpan({ cls: "tasktime-week-change", text: delta });
  button.createSpan({ text: hours(available) + " available" });
  const active = stats.allocation.find(item => item.tag === tag);
  if (active) {
    button.addClass("has-highlight");
    const minutes = items.find(item => item.tag === tag)?.minutes ?? 0;
    const focus = button.createSpan({ cls: "tasktime-cycle-category", text: active.name + " · " + hours(minutes)
      + (minutes ? " · " + shareLabel(minutes, scheduled) : "") });
    if (active.color) focus.style.setProperty("--tt-tint", active.color);
  }
  return button;
}
