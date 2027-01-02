import { below, level, destination, dropZone, remapShortcuts, updatedHiddenCategories, stageCategories, type DropZone } from "../domain/category-organizer";
import { mobileUI } from "./mobile";
import { orderHandle } from "./category-order";
import { Notice, setIcon, type Setting } from "obsidian";
import type { ActivityColor } from "../core/types";
import { categoryDepth, MAX_CATEGORY_DEPTH, categoryBatch, categoryLabel, categoryRoot, categoryTree, normalizeActivityTag, suggestActivityTag, validActivityTag } from "../domain/activity-colors";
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

function categoryRow(plugin: TaskTimePlugin, list: HTMLElement, draft: Draft, root: () => string, updateStatus: () => void, discard: (draft: Draft) => void, preview: (draft?: ActivityColor) => void) {
  const row = list.createDiv({ cls: "tasktime-color-rule" });
  const head = row.createDiv({ cls: "tasktime-rule-head" });
  const toggle = head?.createEl("button", { type: "button", cls: "tasktime-rule-toggle" });
  const symbol = toggle?.createSpan();
  const caption = toggle?.createSpan();
  const count = toggle?.createSpan();
  const fullTag = toggle?.createSpan({ cls: "tasktime-rule-path" });
  const edit = head.createEl("button", { type: "button", cls: "tasktime-rule-edit" });
  setIcon(edit, "pencil");
  const fields = row.createDiv({ cls: "tasktime-category-fields" });
  const picker = categoryColorPicker(fields, row, draft.color, color => { draft.inheritColor = false; draft.color = color; render(); });
  const icon = fields.createEl("button", { cls: "tasktime-icon-toggle", type: "button", attr: { "aria-haspopup": "dialog" } });
  icon.onclick = () => {
    picker.collapse();
    chooseCategoryIcon(plugin.app, draft.icon, draft.color, value => { draft.inheritIcon = false; draft.icon = value; render(); });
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
  const order = head.createDiv({ cls: "tasktime-category-order" });

  const remove = actions.createEl("button", { cls: "clickable-icon tasktime-remove-category", type: "button" });
  const summary = fields.createSpan({ cls: "tasktime-category-removed" });
  const tools = row.createDiv({ cls: "tasktime-tree-tools" });
  const fold = head.createEl("button", { cls: "tasktime-category-fold", type: "button" });
  head.prepend(fold);
  const inherit = (key: "inheritColor" | "inheritIcon", label: string) => {
    const button = tools.createEl("button", { type: "button", text: label });
    button.onclick = () => { draft[key] = !draft[key]; render(); };
    return button;
  };
  const useColor = inherit("inheritColor", "Use parent color");
  const useIcon = inherit("inheritIcon", "Use parent icon");
  function render(changed = true) {
    const parent = draft.parent;
    const segment = draft.segment.trim();
    // Preserve unedited legacy tags, including standalone and alternate-root rules.
    const original = draft.original?.tag;
    const keep = original && !draft.edited && (root() === plugin.data.categoryRootTag || (!parent && original.split("/").length > 3)) &&
      (!parent || parent.tag === parent.original?.tag);
    const orphan = !draft.edited && !parent && original?.split("/").length === 3 ? original.split("/")[1] : "";
    const prefixPath = parent?.tag ?? (orphan ? root() + "/" + orphan : root());
    draft.tag = keep ? original : segment ? prefixPath + "/" + segment : "";
    const parentSegment = parent?.tag.split("/").slice(1).join("/") ?? orphan;
    prefix.setText(parentSegment ? parentSegment + "/" : "");
    prefix.title = parentSegment;
    prefix.hidden = !parentSegment;
    tag.title = draft.tag;
    fullTag?.setText(draft.tag);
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
    icon.style.setProperty("--tt-tint", draft.color);
    setIcon(icon, draft.icon || "image-plus");
    order.querySelector("button")?.setAttribute("aria-label", "Move " + label);
    const action = !draft.original ? "Discard new category" : draft.removed ? "Undo removal" : "Remove category";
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
  remove.onclick = () => {
    picker.collapse();
    if (!draft.original) return discard(draft);
    draft.removed = !draft.removed;
    render();
  };
  render(false);
  function disclose(open: boolean, children: number) {
    if (!toggle || !count) return;
    row.toggleClass("is-open", open || draft.removed);
    edit.disabled = draft.removed;
    edit.setAttribute("aria-expanded", String(open || draft.removed));
    edit.setAttribute("aria-label", (open ? "Close editor for " : "Edit ") + caption.textContent);

    toggle.disabled = draft.removed;
    count.setText(children ? String(children) : "");

    if (!open) picker.collapse();
  }
  return { row, name, tag, order, fold, render, disclose, toggle, edit };
}

export function categorySettings(plugin: TaskTimePlugin,
  row: (name: string, desc: string, render: (setting: Setting) => void) => void,
  save: () => Promise<void>, refreshSettings: () => void, preview: (draft?: ActivityColor) => void) {
  const d = plugin.data;
  let depth = d.categoryDepth;
  let root = d.categoryRootTag;
  let refresh = () => {};
  row("Maximum category depth", "Levels below the root tag. Save all to apply. Deeper categories stay in notes and count toward their nearest visible parent.", setting => {
    setting.addDropdown(dd => {
      for (let i = 1; i <= MAX_CATEGORY_DEPTH; i++) dd.addOption(String(i), i === 1 ? "1 level" : i + " levels");
      dd.setValue(String(depth)).onChange(value => { depth = categoryDepth(Number(value)); refresh(); });
    });
  });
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
  const initial: Draft[] = d.activityColors.map(original => ({ ...original,
    original, segment: original.tag.split("/").pop()!.replace(/^#/, ""), name: categoryLabel(original), tag: original.tag, color: original.color, icon: original.icon, removed: false,
  }));
  const drafts = categoryTree(initial).map(({ rule, children }) => {
    for (const child of children) child.parent = rule;
    return rule;
  });
  const order = [...drafts];
  const pending = d.activityColors.some(rule => rule.pendingTags?.length);
  let review = () => {};
  if (pending) row("Previous category tags", "Review the one-time update before organizing categories. Only enabled note sources are included. Sync your vault first.", setting => {
    setting.addButton(button => button.setButtonText("Review note updates").onClick(() => review()));
  });
  row("Category list", "Select a parent, then choose Add category. Select it again to clear. Use the pencil to edit or drag the grip to reorder or nest.", setting => {
    setting.settingEl.addClass("tasktime-category-editor");
    const list = setting.controlEl.createDiv({ cls: "tasktime-category-rows" });
    const status = setting.controlEl.createSpan({ cls: "tasktime-category-status", attr: { role: "status" } });
    const controls = new Map<Draft, ReturnType<typeof categoryRow>>();
    const reordered = () => drafts.some((draft, index) => draft.original && draft !== order[index]);
    const phone = mobileUI(list.ownerDocument) || setting.settingEl.classList?.contains("tasktime-mobile-setting");
    if (phone) list.addClass("tasktime-mobile-rules");
    const collapsed = new Set(drafts);
    const editing = new Set<Draft>();
    let selected: Draft | undefined;
    const undoMoves: (() => void)[] = [];
    const undo = setting.controlEl.createEl("button", { type: "button", text: "Undo move" });
    undo.hidden = true;
    undo.onclick = () => { undoMoves.pop()?.(); undo.hidden = !undoMoves.length; };
    const siblings = (draft: Draft) => drafts.filter(item => !item.removed && item.parent === draft.parent);
    const children = (draft: Draft) => drafts.filter(item => item.parent === draft);
    const updateStatus = () => {
      if (selected && (level(selected) >= depth || selected.removed)) selected = undefined;
      const groups = new Map<Draft, Draft[]>();
      for (const item of drafts) {
        if (!item.parent) continue;
        if (!groups.has(item.parent)) groups.set(item.parent, []);
        groups.get(item.parent)!.push(item);
      }
      if (phone) list.toggleClass("tasktime-nested-rules", groups.size > 0);
      for (const item of drafts) {
        const buttons = controls.get(item)!;
        const nested = groups.get(item) ?? [];
        const closed = collapsed.has(item) && !item.removed;
        buttons.fold.toggleClass("is-placeholder", !nested.length);
        buttons.fold.disabled = !nested.length;
        if (nested.length) setIcon(buttons.fold, closed ? "chevron-right" : "chevron-down");
        buttons.fold.setAttribute("aria-label", "Subcategories of " + item.name);
        buttons.fold.title = nested.length + " subcategories";
        buttons.fold.setAttribute("aria-expanded", String(!closed));
        buttons.row.toggleClass("is-subcategory", !!item.parent);
        buttons.row.style.setProperty("--tt-level", String(level(item) - 1));
        buttons.row.hidden = !!item.parent && (controls.get(item.parent)!.row.hidden || (!item.parent.removed && collapsed.has(item.parent)));
        if (buttons.row.hidden && selected === item) selected = undefined;
        buttons.row.toggleClass("is-above-limit", level(item) > depth);
        buttons.toggle.title = level(item) > depth ? "Hidden at the current category depth" :
          level(item) === depth ? "Maximum depth reached" : "Select to add a subcategory";
        buttons.row.toggleClass("is-selected-parent", item === selected);
        if (level(item) >= depth) buttons.toggle.removeAttribute("aria-pressed");
        else buttons.toggle.setAttribute("aria-pressed", String(item === selected));
        buttons.render(false);
        buttons.disclose(editing.has(item), nested.filter(child => !child.removed).length);
      }
      const count = drafts.filter(isChanged).length + Number(reordered()) + Number(root !== d.categoryRootTag) + Number(depth !== d.categoryDepth);
      const changes = count ? count + (count === 1 ? " unsaved change" : " unsaved changes") : "";
      status.setText([changes, selected && "Adding under " + (selected.name.trim() || selected.segment || "new category")].filter(Boolean).join(" · "));
    };
    function arrange(items: Draft[]) {
      drafts.splice(0, drafts.length, ...items);
      for (const item of items) list.appendChild(controls.get(item)!.row);
      updateStatus();
    }
    function moveDraft(draft: Draft, target: Draft, zone: DropZone, expanded = false) {
      const dest = destination<Draft>(drafts, draft, target, zone, expanded, depth);
      if (!dest || (dest.parent === draft.parent && dest.order.every((x, i) => x === drafts[i]))) return;
      const before = [...drafts], parent = draft.parent, edited = draft.edited;
      const style = { inheritIcon: draft.inheritIcon, inheritColor: draft.inheritColor, icon: draft.icon, color: draft.color };
      undoMoves.push(() => {
        draft.parent = parent;
        draft.edited = edited || draft.segment !== draft.original?.tag.split("/").pop()?.replace(/^#/, "");
        if (style.color === draft.color) draft.inheritColor = style.inheritColor;
        if (style.icon === draft.icon) draft.inheritIcon = style.inheritIcon;
        if (!parent) draft.inheritColor = draft.inheritIcon = false;
        if (parent) collapsed.delete(parent);
        arrange(before);
      });
      undo.hidden = false;
      if (parent !== dest.parent) {
        draft.parent = dest.parent;
        draft.edited = true;
        draft.inheritColor = draft.inheritIcon = false;
      }
      for (let p = dest.parent; p; p = p.parent) collapsed.delete(p);
      arrange(dest.order);
    }
    function discard(draft: Draft) {
      if (children(draft).length) {
        collapsed.delete(draft);
        updateStatus();
        new Notice("Move or remove the subcategories before removing their parent.");
        return;
      }
      // Move snapshots include the discarded row and must not restore it.
      undoMoves.length = 0;
      undo.hidden = true;
      if (selected === draft) selected = undefined;
      editing.delete(draft);
      collapsed.delete(draft);
      drafts.splice(drafts.indexOf(draft), 1);
      controls.get(draft)!.row.remove();
      controls.delete(draft);
      updateStatus();
      preview();
    }
    function addRow(draft: Draft) {
      const buttons = categoryRow(plugin, list, draft, () => root, updateStatus, discard, preview);
      controls.set(draft, buttons);
      const expand = () => {
        if (collapsed.has(draft)) collapsed.delete(draft);
        else collapsed.add(draft);
        updateStatus();
      };
      buttons.fold.onclick = expand;
      if (!draft.original) editing.add(draft);
      buttons.edit.onclick = () => {
        if (editing.has(draft)) editing.delete(draft);
        else editing.add(draft);
        updateStatus();
      };
      buttons.toggle.onclick = () => {
        if (level(draft) >= depth) return buttons.edit.click();
        selected = selected === draft ? undefined : draft;
        updateStatus();
      };
      const move = (target: Draft, zone: DropZone, expanded = false) => moveDraft(draft, target, zone, expanded);
      orderHandle(buttons.order, buttons.row, () => siblings(draft).map(peer => controls.get(peer)!.row), direction => {
        const peers = siblings(draft);
        const target = peers[peers.indexOf(draft) + direction];
        if (target) move(target, direction < 0 ? "before" : "after");
      }, {
        menu(menu) {
          if (draft.parent) menu.addItem(item => item.setTitle("Move to top level").setIcon("outdent")
            .setDisabled(!destination(drafts, draft, draft, "outside", false, depth)).onClick(() => move(draft, "outside")));
          for (const parent of drafts) {
            if (parent === draft.parent || !destination(drafts, draft, parent, "inside", false, depth)) continue;
            const path = drafts.filter(item => item === parent || below(parent, item)).map(item => item.name).join(" › ");
            menu.addItem(item => item.setTitle("Move under " + path).onClick(() => move(parent, "inside")));
          }
        },
        locate(hit, event) {
          const target = drafts.find(x => controls.get(x)!.row.contains(hit));
          if (!target) return;
          const el = controls.get(target)!.row, rect = el.getBoundingClientRect();
          const zone = dropZone((event.clientY - rect.top) / rect.height, !!target.parent && event.clientX < rect.left + 42);
          if (target === draft && zone !== "outside") return;
          const expanded = !collapsed.has(target);
          const dest = destination<Draft>(drafts, draft, target, zone, expanded, depth);
          if (!dest) return { target: el, marker: "is-drop-invalid", hint: "Cannot move here · Check depth or duplicate tags" };
          const first = zone === "after" && dest.parent === target;
          const marker = first ? "first" : zone === "outside" ? "after" : zone;
          let row = el;
          if (zone === "outside") {
            let top = target;
            while (top.parent) top = top.parent;
            for (const item of drafts) {
              const candidate = controls.get(item)!.row;
              if (!candidate.hidden && (item === top || below(item, top))) row = candidate;
            }
          }
          const hint = zone === "outside" ? "Move to top level" : first ? "First under " + target.name :
            (zone === "inside" ? "Nest under " : zone === "before" ? "Before " : "After ") + target.name;
          const label = event.pointerType === "touch" && draft.name ? draft.name + " · " + hint : hint;
          return { target: row, marker: "is-drop-" + marker, hint: label, commit: () => move(target, zone, expanded) };
        },
      });
      return buttons.name;
    }
    refresh = updateStatus;
    drafts.forEach(addRow);
    updateStatus();
    const add = setting.controlEl.createEl("button", { type: "button", text: "Add category" });
    add.onclick = () => {
      const parent = selected;
      if (parent && (!validActivityTag(parent.tag) || parent.tag.split("/").length !== level(parent) + 1 || level(parent) >= depth)) {
        new Notice("Enter a valid parent tag before adding a subcategory.");
        controls.get(parent)?.tag.focus();
        return;
      }
      if (parent) collapsed.delete(parent);
      undoMoves.length = 0; undo.hidden = true;
      const draft: Draft = { segment: "", name: "", tag: "", color: parent?.color ?? "#4789e6", removed: false,
        ...(parent && { parent, icon: parent.icon, inheritColor: true, inheritIcon: true }) };
      const index = parent ? drafts.indexOf(parent) + drafts.filter(item => below(item, parent)).length + 1 : drafts.length;
      const next = drafts[index];
      drafts.splice(index, 0, draft);
      const field = addRow(draft);
      if (next) list.insertBefore(controls.get(draft)!.row, controls.get(next)!.row);
      updateStatus(); field.focus();
    };
    let busy = false;
    setting.addButton(button => {
      const submit = async (migration: boolean) => {
        if (busy) return;
        if (migration && (reordered() || drafts.some(isChanged) || root !== d.categoryRootTag)) {
          new Notice("Use Save all to review your edits and previous tags together."); return;
        }
        if (!root) { new Notice("Enter a single root tag such as #task."); return; }
        const targetDepth = depth;
        const targetRoot = root;
        const rootChanged = targetRoot !== d.categoryRootTag;
        updateStatus();
        for (const item of drafts) {
          if (item.removed || (!item.name.trim() && !item.tag && !item.original)) continue;
          const control = controls.get(item)!;
          if (control.tag.getAttribute("aria-invalid") === "true" || !item.tag ||
              (item.parent && !item.parent.removed && !item.parent.segment.trim())) {
            for (let p = item.parent; p; p = p.parent) collapsed.delete(p);
            editing.add(item);
            updateStatus();
            control.tag.focus();
            new Notice("Enter one tag segment without # or /. Select a parent before choosing Add category.");
            return;
          }
        }
        const active = drafts.filter(item => !item.removed && (item.original || item.tag || item.name.trim()));
        if (active.some(item => item.parent?.removed)) {
          new Notice("Move or remove the subcategories before removing their parent."); return;
        }
        if (drafts.some(item => item.removed && item.original?.pendingTags?.length)) {
          new Notice("Restore the category and finish updating its previous tags before removal."); return;
        }
        // A root or ancestor rename may change the prefix of an existing hidden path.
        // Only grant this exception when all original parent links remain intact.
        const batch = categoryBatch(active, depth, item => {
          for (let node: Draft | undefined = item; node; node = node.parent) {
            if (!node.original || node.original.tag.split("/").length !== level(node) + 1) return false;
            if (node.parent && node.original.tag.slice(0, node.original.tag.lastIndexOf("/")).toLowerCase() !== node.parent.original?.tag.toLowerCase()) return false;
          }
          return item.segment === item.original?.tag.split("/").pop();
        });
        if (!batch.rules) { new Notice(batch.error); return; }
        busy = true;
        button.setDisabled(true);
        setting.controlEl.inert = true;
        try {
          // A depth-only change must never run tag migration or reorder existing preferences.
          if (!migration && targetDepth !== d.categoryDepth && !rootChanged && !reordered() && !drafts.some(isChanged)) {
            const previous = d.categoryDepth;
            d.categoryDepth = targetDepth;
            try { await save(); }
            catch (error) { d.categoryDepth = previous; throw error; }
            return;
          }
          const rules = stageCategories(batch.rules, active.map(item => item.original));
          const changes = rules.flatMap(rule => (rule.pendingTags ?? []).map(tag => tag + " → " + rule.tag));
          const old = { categoryDepth: d.categoryDepth, categoryRootTag: d.categoryRootTag, activityColors: d.activityColors,
            quickCategoryOrder: d.quickCategoryOrder, hiddenQuickCategories: d.hiddenQuickCategories };
          const plan = changes.length || rootChanged ? await plugin.planCategoryUpdates(rules) : undefined;
          if (plan) {
            const approved = await confirmAction(plugin.app, rootChanged ? "Change root to " + targetRoot + "?" :
              pending ? "Update previous category tags?" : "Update category tags?",
              "Update TaskTime titles in " + plan.writes.length + " files across configured Daily Notes, enabled Weekly Notes and repeat templates. Other notes are excluded. " + changes.join(", "),
              "Update notes", plan.writes.map(write => write.path));
            if (!approved) return;
          }
          if (!setting.settingEl.isConnected || old.activityColors !== d.activityColors || targetRoot !== root || targetDepth !== depth) throw new Error("Settings changed. Reopen Categories.");
          d.categoryDepth = targetDepth;
          d.categoryRootTag = targetRoot;
          d.quickCategoryOrder = remapShortcuts(d.quickCategoryOrder, rules);
          d.hiddenQuickCategories = updatedHiddenCategories(d.hiddenQuickCategories, old.quickCategoryOrder, rules, active.map(item => item.original));
          d.activityColors = rules;
          let checkpoint = false;
          try {
            if (plan?.writes.length) {
              await plugin.persist();
              checkpoint = true;
              await plugin.applyCategoryUpdates(plan, rules);
            }
            d.activityColors = rules.map(rule => {
              const clean: ActivityColor = { ...rule };
              delete clean.pendingTags;
              return clean;
            });
            await save();
          } catch (error) {
            if (checkpoint) { d.activityColors = rules; refreshSettings(); }
            else Object.assign(d, old);
            throw error;
          }
          if (d.showNotifications) new Notice(plan?.writes.length ? "Updated category tags in " + plan.writes.length + " notes." : "Categories saved.");
        } catch (error) {
          new Notice("Category update stopped. " + (error instanceof Error ? error.message : String(error)) +
            " Check the settings and use Save all to retry.", 10000);
        } finally { busy = false; setting.controlEl.inert = false; button.setDisabled(false); }
      };
      review = () => { void submit(true); };
      button.setButtonText("Save all").setCta().onClick(() => submit(false));
      if (phone) {
        const bar = setting.controlEl.createDiv({ cls: "tasktime-category-bar" });
        bar.append(status, undo, add, button.buttonEl);
      }
    });
  });
}
