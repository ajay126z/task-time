import { addCategoryIcon } from "./category-icon";
import { Setting } from "obsidian";
import type { ActivityColor } from "../core/types";
import { activityColor, categoryLabel, categoryTree, compactBlockTitle, withCategory } from "../domain/activity-colors";
import { addDays } from "../domain/plan";
import { weekStart } from "../domain/weekly";
import type TaskTimePlugin from "../main";

/** Infer a generated title on reopen only for the exact label + tag saved in Markdown. */
export function editorCategoryTitle(initial: string, rules: ActivityColor[]) {
  const match = activityColor(initial, rules);
  const label = match ? categoryLabel(match) : "";
  const initialName = match && initial.trim() === match.tag ? label + " " + match.tag : initial;
  let generated = match && initialName.trim() === label + " " + match.tag ? label : "";
  return {
    initialName,
    typed() { generated = ""; },
    choose(name: string, tag: string) {
      const rule = rules.find(item => item.tag === tag);
      const base = generated && name.startsWith(generated + " ") ? name.slice(generated.length).trimStart() : name;
      const tagged = withCategory(base, tag, rules);
      const title = compactBlockTitle(tagged.replace(/(?:^|\s)\^[\w-]+$/, ""));
      generated = rule && !title ? categoryLabel(rule) : "";
      return generated ? generated + " " + tagged : tagged;
    },
  };
}

/** Rank once on open. Use only the planner's in-memory week, with settings order for ties. */
export function categoryShortcuts(plugin: TaskTimePlugin, date: string, rules: ActivityColor[]) {
  const start = weekStart(date, plugin.data.weekStartsOn);
  const counts = new Map<ActivityColor, number>();
  const entries = [...plugin.getWeeklyTasks(start)];
  for (let i = 0; i < 7; i++) {
    const day = addDays(start, i);
    entries.push(...plugin.getPlan(day), ...plugin.getAllDay(day));
  }
  for (const entry of entries) {
    const match = activityColor(entry.name, rules);
    if (match) counts.set(match, (counts.get(match) ?? 0) + 1);
  }
  return [...rules].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0)).slice(0, 3);
}

export function renderCategories(host: HTMLElement, rules: ActivityColor[], shortcuts: ActivityColor[], choose: (tag: string) => void) {
  const setting = new Setting(host).setName("Category");
  const dot = setting.controlEl.createSpan({ cls: "tasktime-category-dot", attr: { "aria-hidden": "true" } });
  const list = host.createDiv({ cls: "tasktime-category-shortcuts", attr: { role: "group", "aria-label": "Quick categories" } });
  const buttons = shortcuts.map(rule => {
    const button = list.createEl("button", { text: categoryLabel(rule), attr: { type: "button", title: rule.tag } });
    addCategoryIcon(button, rule.icon);
    button.style.setProperty("--tt-tint", rule.color);
    button.onclick = () => choose(button.getAttribute("aria-pressed") === "true" ? "" : rule.tag);
    return { button, rule };
  });
  let sync: (name: string) => void = () => {};
  setting.addDropdown(dd => {
    dd.addOption("", "None");
    for (const { rule, children } of categoryTree(rules)) {
      dd.addOption(rule.tag, categoryLabel(rule));
      for (const child of children) dd.addOption(child.tag, categoryLabel(rule) + " › " + categoryLabel(child));
    }
    dd.onChange(choose);
    sync = name => {
      const match = activityColor(name, rules);
      dd.setValue(match?.tag ?? "");
      dot.style.setProperty("--tt-tint", match?.color ?? "var(--text-faint)");
      for (const { rule, button } of buttons) button.setAttribute("aria-pressed", String(rule === match));
    };
  });
  return sync;
}
