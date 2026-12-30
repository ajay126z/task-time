import { Notice, setIcon, type Setting } from "obsidian";
import type { ActivityColor } from "../core/types";
import { categoryBatch, categoryLabel, categoryRoot, normalizeActivityTag, suggestActivityTag, validActivityTag } from "../domain/activity-colors";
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
  const tag = field("Category tag", draft.tag, plugin.data.categoryRootTag + "/deep-work");
  const actions = fields.createDiv({ cls: "tasktime-category-actions" });
  const order = actions.createDiv({ cls: "tasktime-category-order" });
  const up = order.createEl("button", { type: "button" });
  const down = order.createEl("button", { type: "button" });
  setIcon(up, "chevron-up");
  setIcon(down, "chevron-down");
  const remove = actions.createEl("button", { cls: "clickable-icon tasktime-remove-category", type: "button" });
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
    up.title = "Move " + label + " up";
    down.title = "Move " + label + " down";
    up.setAttribute("aria-label", up.title);
    down.setAttribute("aria-label", down.title);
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
    if (suggest) tag.value = draft.tag = suggestActivityTag(draft.name, plugin.data.categoryRootTag);
    render();
  };
  tag.oninput = () => {
    suggest = false;
    draft.tag = tag.value;
    render();
  };
  remove.onclick = () => { picker.collapse(); draft.removed = !draft.removed; render(); };
  render(false);
  return { row, name, up, down };
}

export function categorySettings(plugin: TaskTimePlugin,
  row: (name: string, desc: string, render: (setting: Setting) => void) => void,
  save: () => Promise<void>, preview: (draft?: ActivityColor) => void) {
  const d = plugin.data;
  row("Category root tag", "Used for new tag suggestions. Existing tags and notes stay unchanged. Add up to two levels below the root, such as #task/work/meetings.", setting => {
    setting.addText(text => {
      text.setPlaceholder("#task").setValue(d.categoryRootTag);
      text.inputEl.addEventListener("change", () => {
        const root = categoryRoot(text.getValue());
        text.setValue(root || d.categoryRootTag);
        if (!root) {
          new Notice("Enter one root tag without spaces or slashes, such as #task.");
          return;
        }
        if (root === d.categoryRootTag) return;
        d.categoryRootTag = root;
        void plugin.persist();
      });
    });
  });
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
  row("Category list", "Use the arrows to change order, then Save all. The first matching category determines the color when a title has multiple tags. Removing a category keeps its tags in your notes.", setting => {
    setting.settingEl.addClass("tasktime-category-editor");
    const list = setting.controlEl.createDiv({ cls: "tasktime-category-rows" });
    const header = list.createDiv({ cls: "tasktime-category-header", attr: { "aria-hidden": "true" } });
    for (const text of ["Color", "Icon", "Name", "Markdown tag"]) header.createSpan({ text });
    const status = setting.controlEl.createSpan({ cls: "tasktime-category-status", attr: { role: "status" } });
    const controls = new Map<Draft, ReturnType<typeof categoryRow>>();
    const reordered = () => drafts.some((draft, index) => draft.original && draft.original !== d.activityColors[index]);
    const updateStatus = () => {
      const count = drafts.filter(isChanged).length + Number(reordered());
      status.setText(count ? count + (count === 1 ? " unsaved change" : " unsaved changes") : "");
      const visible = drafts.filter(item => !item.removed);
      for (const item of visible) {
        const buttons = controls.get(item)!;
        buttons.up.disabled = item === visible[0];
        buttons.down.disabled = item === visible[visible.length - 1];
      }
    };
    function addRow(draft: Draft) {
      const buttons = categoryRow(plugin, list, draft, updateStatus, preview);
      controls.set(draft, buttons);
      function move(direction: number) {
        const from = drafts.indexOf(draft);
        let to = from + direction;
        while (drafts[to]?.removed) to += direction;
        if (!drafts[to]) return;
        const target = controls.get(drafts[to])!.row;
        drafts.splice(from, 1);
        drafts.splice(to, 0, draft);
        list.insertBefore(buttons.row, direction < 0 ? target : target.nextSibling);
        updateStatus();
        const next = direction < 0 ? buttons.up : buttons.down;
        (next.disabled ? direction < 0 ? buttons.down : buttons.up : next).focus();
      }
      buttons.up.onclick = () => move(-1);
      buttons.down.onclick = () => move(1);
      return buttons.name;
    }
    drafts.forEach(addRow);
    updateStatus();
    setting.addButton(button => button.setButtonText("Add category").onClick(() => {
      const draft = { name: "", tag: "", color: "#4789e6", removed: false };
      drafts.push(draft);
      addRow(draft).focus();
      updateStatus();
    }));
    setting.addButton(button => button.setButtonText("Save all").setCta().onClick(async () => {
      const batch = categoryBatch(drafts.filter(draft => !draft.removed));
      if (!batch.rules) { new Notice(batch.error); return; }
      button.setDisabled(true);
      try {
        const tagChanged = drafts.some(row => !row.removed && row.original && row.original.tag !== normalizeActivityTag(row.tag));
        const unchanged = !reordered() && drafts.every(row => !row.removed && row.original && row.original.tag === row.tag &&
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
        // Preserve implicit names and aliases on an order-only save.
        d.activityColors = reordered() && drafts.every(item => item.original && !isChanged(item))
          ? drafts.map(item => item.original!) : batch.rules;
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
