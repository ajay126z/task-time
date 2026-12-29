import { newEntryType } from "../../core/config";
import { addCategoryIcon } from "../category-icon";
import { Modal, Setting } from "obsidian";
import type { ActivityColor } from "../../core/types";
import { categoryLabel, withCategory } from "../../domain/activity-colors";
import { categoryTitle } from "../../domain/block-paint";
import { formatClock, formatDuration } from "../../domain/plan";
import type TaskTimePlugin from "../../main";

/** A single selection, independent of the pane's persistent Paint gesture. */
export function pickCategory(plugin: TaskTimePlugin, rules: ActivityColor[], day: string,
  start: number, duration: number, openEditor: (event: boolean, title: string) => void, clearPreview: () => void) {
  const picker = new Modal(plugin.app);
  // Let a synchronous handoff to the full editor claim the selection first.
  picker.onClose = () => queueMicrotask(clearPreview);
  const root = picker.contentEl;
  root.addClass("tasktime-dialog");
  picker.setTitle("Choose a category");
  const clock = (minute: number) => formatClock(minute, plugin.data.clockFormat);
  root.createEl("p", { text: [day, clock(start) + "–" + clock(start + duration), formatDuration(duration)].join(" · ") });
  let event = newEntryType(plugin.data) === "event";
  if (plugin.data.timedTaskFormat === "mixed") {
    new Setting(root).setName("Add as").addDropdown(dd => dd.addOption("task", "Task").addOption("event", "Event")
      .setValue(plugin.data.defaultEntryType).onChange(value => { event = value === "event"; }));
  }
  let title = "";
  new Setting(root).setName("Title (optional)").addText(field => {
    field.inputEl.setAttribute("aria-label", "Activity title");
    field.setPlaceholder("Use category name").onChange(value => { title = value.trim(); });
  });
  root.createEl("p", { cls: "tasktime-hint", text: "Choose a category to save immediately. Leave the title blank to use the category name." });
  const list = root.createDiv({ cls: "tasktime-category-picker" });
  for (const rule of rules) {
    const { tag, color } = rule;
    const defaultName = categoryTitle(rule);
    const button = list.createEl("button", { text: categoryLabel(rule), attr: { title: tag } });
    addCategoryIcon(button, rule.icon);
    button.style.setProperty("--tt-tint", color);
    button.onclick = () => {
      picker.close();
      const name = title ? withCategory(title, tag, rules) : defaultName;
      void plugin.addActivity(day, { name, start, duration, plainBullet: event });
    };
  }
  new Setting(root).addButton(button => button.setButtonText("Cancel").onClick(() => picker.close()))
    .addButton(button => button.setButtonText("Open full dialog").onClick(() => {
      picker.close();
      openEditor(event, title);
    }));
  picker.open();
}
