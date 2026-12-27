import type { Activity } from "../../core/types";
import { activitySummary } from "../../domain/activity-colors";
import { formatDuration } from "../../domain/plan";
import type { WeekViewOptions } from "./week";

/** Attach the legend before measuring the grid so it shares the pane with the time axis. */
export function blockAppearance(wrap: HTMLElement, o: WeekViewOptions, from: number, to: number) {
  const rules = o.activityColors ?? [];
  const summary = rules.length ? activitySummary(o.days, o.plans, rules, from, to) : undefined;
  const selection = o.blockHighlight ?? {};
  const chips = new Map<string, HTMLElement>();
  const buttons = new Map<HTMLElement, string | undefined>();
  function highlight() {
    if (!chips.size) return;
    for (const [tag, chip] of chips) chip.setAttribute("aria-pressed", String(tag === selection.tag));
    for (const [button, tag] of buttons) {
      button.classList.toggle("is-muted-activity", !!selection.tag && tag !== selection.tag);
    }
  }
  if (summary?.totals.size && o.showActivityLegend !== false) {
    const legend = wrap.createDiv({ cls: "tasktime-activity-legend", attr: { role: "group", "aria-label": "Highlight an activity" } });
    for (const { tag, color } of rules) {
      const minutes = summary.totals.get(tag);
      if (!minutes) continue;
      const chip = legend.createEl("button", { text: tag + " · " + formatDuration(minutes) });
      chip.style.setProperty("--tt-tint", color);
      chip.onclick = () => {
        selection.tag = selection.tag === tag ? undefined : tag;
        highlight();
      };
      chips.set(tag, chip);
    }
  }
  if (selection.tag && !chips.has(selection.tag)) selection.tag = undefined;

  function track(button: HTMLElement, activity?: Activity) {
    const rule = activity && summary?.colors.get(activity);
    if (rule) button.style.setProperty("--tt-tint", rule.color);
    if (activity?.done && !activity.plainBullet) button.addClass("is-block-done");
    if (chips.size) buttons.set(button, rule?.tag);
  }

  // Span a label across adjacent single-entry rectangles, leaving each button independent.
  function run(across: number, single: boolean) {
    let label: HTMLElement | undefined;
    let last = -2, key = "", length = 1;
    return (button: HTMLElement, index: number, alone: boolean, continuation: boolean, identity: string, text: string) => {
      if (!continuation) {
        label = button.createSpan({ cls: "tasktime-block-label", text });
        length = 1;
      } else if (label && alone && last + 1 === index && identity === key && (!single || index % across !== 0)) {
        label.style.setProperty("--tt-run", String(++length));
      } else label = undefined;
      if (!alone || (o.blockShape && o.blockShape !== "rectangle")) label = undefined;
      last = index;
      key = identity;
    };
  }
  return { track, highlight, run };
}
