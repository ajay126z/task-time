import { mobileUI } from "./mobile";
import { orderHandle } from "./category-order";
import { Notice, setIcon, type Setting } from "obsidian";
import type { ActivityColor } from "../core/types";
import { categoryBatch, categoryLabel, categoryRoot, categoryTree, normalizeActivityTag, suggestActivityTag, validActivityTag } from "../domain/activity-colors";
import type TaskTimePlugin from "../main";
import { chooseCategoryIcon, iconLabel } from "./category-icon-picker";
import { categoryColorPicker } from "./category-color-picker";
import { confirmAction } from "./confirm-action";

interface Draft extends ActivityColor {
  original?: ActivityColor;
  parent?: Draft;
  segment: string;
  edited?: boolean;
  name: string;
  removed: boolean;
}

function isChanged(draft: Draft) {
  const original = draft.original;
  if (!original) return !draft.removed && !!(draft.name.trim() || draft.tag.trim());
  return draft.removed || draft.name.trim() !== categoryLabel(original) ||
    normalizeActivityTag(draft.tag) !== original.tag || draft.color !== original.color || draft.icon !== original.icon ||
    !!draft.inheritIcon !== !!original.inheritIcon || !!draft.inheritColor !== !!original.inheritColor;
}

function categoryRow(plugin: TaskTimePlugin, list: HTMLElement, draft: Draft, root: () => string, updateStatus: () => void, preview: (draft?: ActivityColor) => void) {
  const row = list.createDiv({ cls: "tasktime-color-rule" });
  const head = mobileUI(list.ownerDocument) ? row.createDiv({ cls: "tasktime-rule-head" }) : undefined;
  const toggle = head?.createEl("button", { type: "button", cls: "tasktime-rule-toggle" });
  const symbol = toggle?.createSpan();
  const caption = toggle?.createSpan();
  const count = toggle?.createSpan();
  const arrow = toggle?.createSpan();
  const fields = row.createDiv({ cls: "tasktime-category-fields" });
  const picker = categoryColorPicker(fields, row, draft.color, color => { draft.inheritColor = false; draft.color = color; render(); });
  const icon = fields.createEl("button", { cls: "tasktime-icon-toggle", type: "button", attr: { "aria-haspopup": "dialog" } });
  icon.onclick = () => {
    picker.collapse();
    chooseCategoryIcon(plugin.app, draft.icon, value => { draft.inheritIcon = false; draft.icon = value; render(); });
  };
  const field = (label: string, value: string, placeholder: string) => {
    const host = fields.createEl("label", { cls: "tasktime-category-field" });
    host.createSpan({ text: label });
    return host.createEl("input", { type: "text", value, placeholder, attr: { "aria-label": label } });
  };
  const name = field("Category name", draft.name, "Deep work");
  const tag = field("Category tag", draft.segment, "deep-work");
  const path = tag.parentElement!;
  path.addClass("tasktime-tag-path");
  const prefix = path.createEl("small");
  path.insertBefore(prefix, tag);
  const actions = fields.createDiv({ cls: "tasktime-category-actions" });
  const order = (head ?? actions).createDiv({ cls: "tasktime-category-order" });
  if (head) head.prepend(order);
  const remove = actions.createEl("button", { cls: "clickable-icon tasktime-remove-category", type: "button" });
  const summary = fields.createSpan({ cls: "tasktime-category-removed" });
  const tools = row.createDiv({ cls: "tasktime-tree-tools" });
  const fold = fields.createEl("button", { cls: "tasktime-category-fold", type: "button" });
  fields.prepend(fold);
  const add = actions.createEl("button", { cls: "tasktime-category-add", type: "button", title: "Add subcategory" });
  actions.prepend(add);
  if (head) add.setText("Add subcategory");
  else setIcon(add, "plus");
  const inherit = (key: "inheritColor" | "inheritIcon", label: string) => {
    const button = tools.createEl("button", { type: "button", text: label });
    button.onclick = () => { draft[key] = !draft[key]; render(); };
    return button;
  };
  const useColor = inherit("inheritColor", "Use parent color");
  const useIcon = inherit("inheritIcon", "Use parent icon");
  const aliases = draft.original?.aliases;
  if (aliases?.length) fields.createSpan({ cls: "tasktime-category-aliases", text: "Also matches " + aliases.join(", ") });
  function render(changed = true) {
    const parent = draft.parent;
    const segment = draft.segment.trim();
    // Preserve unedited legacy tags, including standalone and alternate-root rules.
    const original = draft.original?.tag;
    const keep = original && !draft.edited && (root() === plugin.data.categoryRootTag || original.split("/").length > 3) &&
      (!parent || parent.tag === parent.original?.tag);
    const orphan = !parent && original?.split("/").length === 3 ? original.split("/")[1] : "";
    const prefixPath = parent?.tag ?? (orphan ? root() + "/" + orphan : root());
    draft.tag = keep ? original : segment ? prefixPath + "/" + segment : "";
    const parentSegment = parent?.segment ?? orphan;
    prefix.setText(parentSegment ? parentSegment + "/" : "");
    prefix.title = parentSegment;
    prefix.hidden = !parentSegment;
    tag.title = draft.tag;
    const invalid = !keep && (!!segment && !/^[\p{L}\p{N}_-]+$/u.test(segment));
    tag.setAttribute("aria-invalid", String(invalid));
    if (invalid) tag.title = "Enter a single tag segment without # or /.";
    if (parent && draft.inheritColor) {
      draft.color = parent.color;
      picker.sync(parent.color);
    }
    if (parent && draft.inheritIcon) draft.icon = parent.icon;
    useColor.hidden = useIcon.hidden = !parent;
    useColor.setAttribute("aria-pressed", String(!!draft.inheritColor));
    useIcon.setAttribute("aria-pressed", String(!!draft.inheritIcon));
    const normalized = normalizeActivityTag(draft.tag);
    add.hidden = !!parent || !validActivityTag(normalized) || normalized.split("/").length !== 2;
    add.setAttribute("aria-label", "Add subcategory to " + draft.name);
    tools.hidden = draft.removed || !parent;
    const current = { name: draft.name.trim(), tag: validActivityTag(normalized) ? normalized : "#activity", color: draft.color, icon: draft.icon };
    const label = categoryLabel(current);
    if (symbol && caption) {
      caption.setText(label);
      symbol.style.setProperty("--tt-tint", draft.color);
      setIcon(symbol, draft.icon || "circle");
    }
    icon.setAttribute("aria-label", "Choose icon for " + label + " · " + iconLabel(draft.icon));
    icon.title = icon.getAttribute("aria-label") ?? "";
    setIcon(icon, draft.icon || "image-plus");
    order.querySelector("button")?.setAttribute("aria-label", "Reorder " + label);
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
    if (suggest) {
      tag.value = draft.segment = suggestActivityTag(draft.name).split("/")[1] ?? "";
    }
    render();
  };
  tag.oninput = () => {
    suggest = false;
    draft.segment = tag.value;
    draft.edited = true;
    render();
  };
  remove.onclick = () => { picker.collapse(); draft.removed = !draft.removed; render(); };
  render(false);
  function disclose(open: boolean, children: number) {
    if (!toggle || !arrow || !count) return;
    row.toggleClass("is-open", open || draft.removed);
    toggle.setAttribute("aria-expanded", String(open || draft.removed));
    toggle.disabled = draft.removed;
    count.setText(children ? String(children) : "");
    setIcon(arrow, open ? "chevron-down" : "chevron-right");
    if (!open) picker.collapse();
  }
  return { row, name, tag, order, fold, add, render, disclose, toggle };
}

export function categorySettings(plugin: TaskTimePlugin,
  row: (name: string, desc: string, render: (setting: Setting) => void) => void,
  save: () => Promise<void>, preview: (draft?: ActivityColor) => void) {
  const d = plugin.data;
  let root = d.categoryRootTag;
  let refresh = () => {};
  row("Category root tag", "Applies to all categories. Save all previews changes to TaskTime entries in Daily Notes, Weekly Notes and repeat templates. Other text stays unchanged.", setting => {
    setting.addText(text => {
      text.setPlaceholder("#task").setValue(root);
      const update = () => {
        root = categoryRoot(text.getValue());
        text.inputEl.setAttribute("aria-invalid", String(!root));
        refresh();
      };
      text.inputEl.oninput = update;
      text.inputEl.onchange = () => { update(); if (root) text.setValue(root); };
    });
  });
  row("When changing category tags", "For individual renames only. Root changes always include a note update preview.", setting => {
    setting.addDropdown(dd => dd.addOption("alias", "Keep previous tags as aliases").addOption("update", "Update tags in notes")
      .setValue(d.updateCategoryNotes ? "update" : "alias").onChange(async value => {
        d.updateCategoryNotes = value === "update";
        await plugin.persist();
      }));
  });
  const initial: Draft[] = d.activityColors.map(original => ({ ...original,
    original, segment: original.tag.split("/").at(-1)!.replace(/^#/, ""), name: categoryLabel(original), tag: original.tag, color: original.color, icon: original.icon, removed: false,
  }));
  const drafts = categoryTree(initial).flatMap(({ rule, children }) => {
    for (const child of children) child.parent = rule;
    return [rule, ...children];
  });
  const order = [...drafts];
  row("Category list", "Drag the grip to reorder, or tap it for move options. Use + to add a subcategory. Enter one tag segment per row.", setting => {
    setting.settingEl.addClass("tasktime-category-editor");
    const list = setting.controlEl.createDiv({ cls: "tasktime-category-rows" });
    const header = list.createDiv({ cls: "tasktime-category-header", attr: { "aria-hidden": "true" } });
    for (const text of ["", "Color", "Icon", "Name", "Tag path"]) header.createSpan({ text });
    const status = setting.controlEl.createSpan({ cls: "tasktime-category-status", attr: { role: "status" } });
    const controls = new Map<Draft, ReturnType<typeof categoryRow>>();
    const reordered = () => drafts.some((draft, index) => draft.original && draft !== order[index]);
    const phone = mobileUI(list.ownerDocument);
    if (phone) list.addClass("tasktime-mobile-rules");
    const collapsed = new Set(phone ? drafts : drafts.filter(item => drafts.some(child => child.parent === item)));
    const siblings = (draft: Draft) => drafts.filter(item => !item.removed && item.parent === draft.parent);
    const children = (draft: Draft) => drafts.filter(item => item.parent === draft);
    const updateStatus = () => {
      for (const item of drafts) {
        const buttons = controls.get(item)!;
        const nested = children(item);
        const closed = collapsed.has(item) && !item.removed;
        buttons.fold.toggleClass("is-placeholder", !nested.length);
        buttons.fold.disabled = !nested.length;
        if (nested.length) setIcon(buttons.fold, closed ? "chevron-right" : "chevron-down");
        buttons.fold.setAttribute("aria-label", "Subcategories of " + item.name);
        buttons.fold.title = nested.length + " subcategories";
        buttons.fold.setAttribute("aria-expanded", String(!closed));
        buttons.row.toggleClass("is-subcategory", !!item.parent);
        buttons.row.hidden = !!item.parent && !item.parent.removed && collapsed.has(item.parent);
        buttons.render(false);
        buttons.disclose(!closed, nested.filter(child => !child.removed).length);
      }
      header.lastElementChild?.setText(root ? "Tag · " + root : "Invalid root");
      const count = drafts.filter(isChanged).length + Number(reordered()) + Number(root !== d.categoryRootTag);
      status.setText(count ? count + (count === 1 ? " unsaved change" : " unsaved changes") : "");
    };
    function addRow(draft: Draft) {
      const buttons = categoryRow(plugin, list, draft, () => root, updateStatus, preview);
      controls.set(draft, buttons);
      const expand = () => {
        if (collapsed.has(draft)) collapsed.delete(draft);
        else collapsed.add(draft);
        updateStatus();
      };
      buttons.fold.onclick = expand;
      if (buttons.toggle) buttons.toggle.onclick = expand;
      buttons.add.onclick = () => {
        collapsed.delete(draft);
        const child: Draft = { parent: draft, segment: "", name: "", tag: "", removed: false,
          color: draft.color, icon: draft.icon, inheritColor: true, inheritIcon: true };
        const index = drafts.indexOf(draft) + children(draft).length + 1;
        const next = drafts[index];
        drafts.splice(index, 0, child);
        const field = addRow(child);
        if (next) list.insertBefore(controls.get(child)!.row, controls.get(next)!.row);
        updateStatus();
        field.focus();
      };
      function move(direction: number) {
        const peers = siblings(draft);
        const target = peers[peers.indexOf(draft) + direction];
        if (!target) return;
        const group = drafts.splice(drafts.indexOf(draft), children(draft).length + 1);
        const index = drafts.indexOf(target) + (direction < 0 ? 0 : children(target).length + 1);
        const next = drafts[index];
        drafts.splice(index, 0, ...group);
        for (const item of group) list.insertBefore(controls.get(item)!.row, next ? controls.get(next)!.row : null);
        updateStatus();
      }
      orderHandle(buttons.order, buttons.row, () => siblings(draft).map(peer => controls.get(peer)!.row), move);
      return buttons.name;
    }
    refresh = updateStatus;
    drafts.forEach(addRow);
    updateStatus();
    setting.addButton(button => button.setButtonText("Add category").onClick(() => {
      const draft = { segment: "", name: "", tag: "", color: "#4789e6", removed: false };
      drafts.push(draft);
      addRow(draft).focus();
      updateStatus();
    }));
    setting.addButton(button => button.setButtonText("Save all").setCta().onClick(async () => {
      if (!root) { new Notice("Enter a single root tag such as #task."); return; }
      const targetRoot = root;
      const rootChanged = targetRoot !== d.categoryRootTag;
      updateStatus();
      for (const item of drafts) {
        if (item.removed || (!item.name.trim() && !item.tag && !item.original)) continue;
        const control = controls.get(item)!;
        if (control.tag.getAttribute("aria-invalid") === "true" || !item.tag ||
            (item.parent && !item.parent.removed && !item.parent.segment.trim())) {
          if (item.parent) collapsed.delete(item.parent);
          collapsed.delete(item);
          updateStatus();
          control.tag.focus();
          new Notice("Enter one tag segment without # or /. Use + for a subcategory.");
          return;
        }
      }
      const batch = categoryBatch(drafts.filter(draft => !draft.removed));
      if (!batch.rules) { new Notice(batch.error); return; }
      button.setDisabled(true);
      try {
        const tagChanged = drafts.some(row => !row.removed && row.original && row.original.tag !== normalizeActivityTag(row.tag));
        const unchanged = !reordered() && drafts.every(row => row.original && !isChanged(row));
        // An unchanged save retries previous aliases. Name and color edits alone never scan notes.
        // Keep the exact same array through planning, persistence and guarded note updates.
        const rules = drafts.every(item => item.original && !isChanged(item))
          ? (reordered() ? drafts : initial).map(item => item.original!) : batch.rules;
        const plan = rootChanged || (d.updateCategoryNotes && (tagChanged || unchanged))
          ? await plugin.planCategoryUpdates(rules, rootChanged) : undefined;
        if (plan && (rootChanged || plan.writes.length)) {
          const changes = rules.flatMap(rule => (rule.aliases ?? []).map(alias => alias + " → " + rule.tag));
          const approved = await confirmAction(plugin.app, rootChanged ? "Change root to " + targetRoot + "?" : "Update category tags?",
            "Replace previous tags in task and event titles across " + plan.writes.length + " notes. " + changes.join(", "),
            "Update notes", plan.writes.map(write => write.path));
          if (!approved) return;
        }
        const oldRoot = d.categoryRootTag;
        const oldRules = d.activityColors;
        d.categoryRootTag = targetRoot;
        d.activityColors = rules;
        try {
          await save();
        } catch (error) {
          d.categoryRootTag = oldRoot;
          d.activityColors = oldRules;
          throw error;
        }
        if (plan?.writes.length) {
          await plugin.applyCategoryUpdates(plan, rules);
          if (d.showNotifications) new Notice("Updated category tags in " + plan.writes.length + " notes.");
        } else if (d.showNotifications) new Notice("Categories saved.");
      } catch (error) {
        new Notice("Category update stopped. " + (error instanceof Error ? error.message : String(error)) +
          " Check the settings and use Save all to retry.", 10000);
      } finally { button.setDisabled(false); }
    }));
  });
}
