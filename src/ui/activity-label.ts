import type { ActivityColor } from "../core/types";
import { categoryLabel, categoryParts } from "../domain/activity-colors";
import { renderTaskTitle, taskTitleParts, type OpenTaskLink } from "./task-links";

/** Keep links interactive in lists and use their visible text in passive previews. */
export function renderActivityLabel(host: HTMLElement, title: string, colors?: ActivityColor[], open?: OpenTaskLink) {
  const { name, categories } = categoryParts(title, colors);
  renderTaskTitle(host, open ? name : taskTitleParts(name).map(part => part.text).join(""), open);
  for (const rule of categories) {
    const label = categoryLabel(rule);
    const chip = host.createSpan({ cls: "tasktime-category-chip", text: label, attr: { "aria-label": "Category " + label } });
    chip.style.setProperty("--tt-tint", rule.color);
  }
}
