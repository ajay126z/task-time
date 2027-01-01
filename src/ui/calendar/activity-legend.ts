import { flattenGroups, categoryGroups, categoryMatches, legendBranch } from "../../domain/category-groups";
import { revealFilter } from "../mobile";
import { addCategoryIcon } from "../category-icon";
import type { Activity, ActivityColor } from "../../core/types";
import { activityColor, activitySummary, categoryLabel } from "../../domain/activity-colors";
import { formatDuration } from "../../domain/plan";

export interface ActivityHighlight { tag?: string; changed?: () => void; untimed?: Activity[] }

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
    el.classList.toggle("is-muted-activity", !categoryMatches(selection.tag, tags.get(el)));
  }
  if (show && selection.untimed) {
    for (const activity of selection.untimed) {
      const rule = activityColor(activity.name, rules);
      if (rule && !summary.totals.has(rule.tag)) summary.totals.set(rule.tag, 0);
    }
  }
  if (show && selection.tag) {
    const path = selection.tag.replace("/*", "");
    if (rules.some(rule => rule.tag === path) && !summary.totals.has(path) &&
        !Array.from(summary.totals.keys()).some(tag => categoryMatches(selection.tag, tag))) summary.totals.set(path, 0);
  }
  if (show && summary.totals.size) {
    const legend = root.createDiv({ cls: "tasktime-activity-legend", attr: { role: "group", "aria-label": "Filter by category" } });
    const groups = categoryGroups(rules.filter(rule => summary.totals.has(rule.tag)).map(rule => ({
      tag: rule.tag, name: categoryLabel(rule), color: rule.color, minutes: summary.totals.get(rule.tag)!,
    })), rules);
    const order = rules.map(rule => rule.tag);
    groups.sort((a, b) => order.indexOf(a.tag.replace("/*", "")) - order.indexOf(b.tag.replace("/*", "")));
    const clear = legend.createEl("button", { cls: "tasktime-all-categories", text: "← All", attr: { "aria-label": "All categories" } });
    clear.onclick = () => {
      const parent = legendBranch(groups, selection.tag);
      const previous = selection.tag;
      choose(undefined);
      if (previous) chips.get(groups.find(g => categoryMatches(g.tag, parent?.tag ?? previous))?.tag ?? previous)?.focus({ preventScroll: true });
    };
    function choose(tag?: string) {
      selection.tag = tag;
      refresh();
      root.querySelectorAll(".tasktime-highlightable").forEach(update);
      selection.changed?.();
    }
    const rows = flattenGroups(groups);
    const up = rows.some(item => item.children.some(child => child.children.length))
      ? legend.createEl("button", { cls: "tasktime-legend-up" }) : undefined;
    for (const item of rows) {
      const { tag, name, color, minutes } = item;
      const path = tag.replace("/*", "");
      const time = minutes ? " · " + formatDuration(minutes) : "";
      const chip = legend.createEl("button", { attr: { title: path + time, "aria-label": name + time } });
      addCategoryIcon(chip, rules.find(rule => rule.tag === path)?.icon);
      chip.createSpan({ cls: "tasktime-legend-name", text: name });
      chip.createSpan({ cls: "tasktime-legend-time", text: time });
      const count = item.children.filter(child => child.tag !== path).length;
      if (count) chip.createSpan({ cls: "tasktime-branch-count", text: "+" + count, attr: { title: "Show subcategories" } });
      if (color) chip.style.setProperty("--tt-tint", color);
      chip.onclick = () => {
        choose(selection.tag === tag ? undefined : tag);
        if (chip.hidden) legend.querySelector<HTMLElement>("button:not([hidden])")?.focus();
      };
      chips.set(tag, chip);
    }
    function refresh() {
      const branch = legendBranch(groups, selection.tag);
      const ancestor = rows.find(item => branch && item.children.includes(branch));
      if (up) up.hidden = !ancestor;
      if (up && ancestor) {
        up.setText("← " + ancestor.name);
        up.onclick = () => { choose(ancestor.tag); chips.get(ancestor.tag)?.focus(); };
      }
      clear.hidden = !selection.tag;
      revealFilter(legend);
      const visible = new Set((branch ? [branch, ...branch.children] : groups).map(item => item.tag));
      for (const [key, button] of chips) {
        button.hidden = !visible.has(key);
        button.setAttribute("aria-pressed", String(key === selection.tag));
        if (key.endsWith("/*")) button.setAttribute("aria-expanded", String(branch?.tag === key));
      }
    }
    if (selection.tag && !chips.has(selection.tag)) selection.tag = undefined;
    refresh();
  } else selection.tag = undefined;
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
