import { Notice, setIcon, type Setting } from "obsidian";
import type { ActivityColor } from "../core/types";
import { categoryBatch, categoryLabel, normalizeActivityTag, suggestActivityTag, validActivityTag } from "../domain/activity-colors";
import type TaskTimePlugin from "../main";
import { chooseCategoryIcon, iconLabel } from "./category-icon-picker";
import { categoryColorPicker } from "./category-color-picker";
import { confirmAction } from "./confirm-action";

interface Draft extends ActivityColor {
  original?: ActivityColor;
  name: string;
  removed: boolean;
}

function isChanged(draft: Draft) {
  const original = draft.original;
  if (!original) return !draft.removed && !!(draft.name.trim() || draft.tag.trim());
  return draft.removed || draft.name.trim() !== categoryLabel(original) ||
    normalizeActivityTag(draft.tag) !== original.tag || draft.color !== original.color || draft.icon !== original.icon;
}

function categoryRow(plugin: TaskTimePlugin, list: HTMLElement, draft: Draft, updateStatus: () => void, preview: (draft?: ActivityColor) => void) {
  const row = list.createDiv({ cls: "tasktime-color-rule" });
  const fields = row.createDiv({ cls: "tasktime-category-fields" });
  const picker = categoryColorPicker(fields, row, draft.color, color => { draft.color = color; render(); });
  const icon = fields.createEl("button", { cls: "tasktime-icon-toggle", type: "button", attr: { "aria-haspopup": "dialog" } });
  icon.onclick = () => {
    picker.collapse();
    chooseCategoryIcon(plugin.app, draft.icon, value => { draft.icon = value; render(); });
  };
  const field = (label: string, value: string, placeholder: string) => {
    const host = fields.createEl("label", { cls: "tasktime-category-field" });
    host.createSpan({ text: label });
    return host.createEl("input", { type: "text", value, placeholder, attr: { "aria-label": label } });
  };
  const name = field("Category name", draft.name, "Deep work");
  const tag = field("Category tag", draft.tag, "#task/deep-work");
  const remove = fields.createEl("button", { cls: "clickable-icon tasktime-remove-category", type: "button" });
  const summary = fields.createSpan({ cls: "tasktime-category-removed" });
  const aliases = draft.original?.aliases;
  if (aliases?.length) fields.createSpan({ cls: "tasktime-category-aliases", text: "Also matches " + aliases.join(", ") });
  function render(changed = true) {
    const normalized = normalizeActivityTag(draft.tag);
    const current = { name: draft.name.trim(), tag: validActivityTag(normalized) ? normalized : "#activity", color: draft.color, icon: draft.icon };
    const label = categoryLabel(current);
    icon.setAttribute("aria-label", "Choose icon for " + label + " · " + iconLabel(draft.icon));
    icon.title = icon.getAttribute("aria-label") ?? "";
    setIcon(icon, draft.icon || "image-plus");
    const action = draft.removed ? "Undo removal" : "Remove category";
    row.toggleClass("is-pending-removal", draft.removed);
    remove.setAttribute("aria-label", action + " · " + label);
    remove.title = action;
    setIcon(remove, draft.removed ? "undo-2" : "trash-2");
    summary.setText(label + " · Removed on save");
    picker.badge.setText(label);
    row.toggleClass("is-edited", isChanged(draft));
    if (changed) {
      updateStatus();
      preview(draft.removed ? undefined : current);
    }
  }
  let suggest = !draft.original && !draft.tag;
  name.oninput = () => {
    draft.name = name.value;
    if (suggest) tag.value = draft.tag = suggestActivityTag(draft.name);
    render();
  };
  tag.oninput = () => {
    suggest = false;
    draft.tag = tag.value;
    render();
  };
  remove.onclick = () => { picker.collapse(); draft.removed = !draft.removed; render(); };
  render(false);
  return name;
}

export function categorySettings(plugin: TaskTimePlugin,
  row: (name: string, desc: string, render: (setting: Setting) => void) => void,
  save: () => Promise<void>, preview: (draft?: ActivityColor) => void) {
  const d = plugin.data;
  row("When changing category tags", "Aliases keep Markdown unchanged. Update tags in notes asks for confirmation before rewriting tags in Daily Notes, Weekly Notes and repeat templates.", setting => {
    setting.addDropdown(dd => dd.addOption("alias", "Keep previous tags as aliases").addOption("update", "Update tags in notes")
      .setValue(d.updateCategoryNotes ? "update" : "alias").onChange(async value => {
        d.updateCategoryNotes = value === "update";
        await plugin.persist();
      }));
  });
  const drafts: Draft[] = d.activityColors.map(original => ({
    original, name: categoryLabel(original), tag: original.tag, color: original.color, icon: original.icon, removed: false,
  }));
  row("Category list", "Choose icons and colors here. Use Blocks → Block labels to show icons on tiles. Removing a category keeps its tags in your notes.", setting => {
    setting.settingEl.addClass("tasktime-category-editor");
    const list = setting.controlEl.createDiv({ cls: "tasktime-category-rows" });
    const header = list.createDiv({ cls: "tasktime-category-header", attr: { "aria-hidden": "true" } });
    for (const text of ["Color", "Icon", "Name", "Markdown tag"]) header.createSpan({ text });
    const status = setting.controlEl.createSpan({ cls: "tasktime-category-status", attr: { role: "status" } });
    const updateStatus = () => {
      const count = drafts.filter(isChanged).length;
      status.setText(count ? count + (count === 1 ? " unsaved change" : " unsaved changes") : "");
    };
    for (const draft of drafts) categoryRow(plugin, list, draft, updateStatus, preview);
    updateStatus();
    setting.addButton(button => button.setButtonText("Add category").onClick(() => {
      const draft = { name: "", tag: "", color: "#4789e6", removed: false };
      drafts.push(draft);
      categoryRow(plugin, list, draft, updateStatus, preview).focus();
    }));
    setting.addButton(button => button.setButtonText("Save all").setCta().onClick(async () => {
      const batch = categoryBatch(drafts.filter(draft => !draft.removed));
      if (!batch.rules) { new Notice(batch.error); return; }
      button.setDisabled(true);
      try {
        const tagChanged = drafts.some(row => !row.removed && row.original && row.original.tag !== normalizeActivityTag(row.tag));
        const unchanged = drafts.every(row => !row.removed && row.original && row.original.tag === row.tag &&
          row.name === categoryLabel(row.original) && row.color === row.original.color && row.icon === row.original.icon);
        // An unchanged save retries previous aliases. Name and color edits alone never scan notes.
        const plan = d.updateCategoryNotes && (tagChanged || unchanged) ? await plugin.planCategoryUpdates(batch.rules) : undefined;
        if (plan?.writes.length) {
          const changes = batch.rules.flatMap(rule => (rule.aliases ?? []).map(alias => alias + " → " + rule.tag));
          const approved = await confirmAction(plugin.app, "Update category tags?",
            "Replace previous tags in task and event titles across " + plan.writes.length + " notes. " + changes.join(", "),
            "Update notes", plan.writes.map(write => write.path));
          if (!approved) return;
        }
        d.activityColors = batch.rules;
        await save();
        if (plan?.writes.length) {
          await plugin.applyCategoryUpdates(plan, batch.rules);
          if (d.showNotifications) new Notice("Updated category tags in " + plan.writes.length + " notes.");
        } else if (d.showNotifications) new Notice("Categories saved.");
      } catch (error) {
        new Notice("Category update stopped. " + (error instanceof Error ? error.message : String(error)) +
          " Check the settings and use Save all to retry.", 10000);
      } finally { button.setDisabled(false); }
    }));
  });
}
