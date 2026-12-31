import { timerOptions } from "../timer-options";
import { currentFreeSlot, type Recording, type TimerSlot } from "../../domain/activity-timer";
import { newEntryType } from "../../core/config";
import { addCategoryIcon } from "../category-icon";
import { mobileUI, presentTaskSheet } from "../mobile";
import { orderHandle } from "../category-order";
import { Modal, Notice, Setting } from "obsidian";
import type { ActivityColor } from "../../core/types";
import { categoryLabel, categoryTree, quickCategories, withCategory } from "../../domain/activity-colors";
import { categoryTitle } from "../../domain/block-paint";
import { formatClock, formatDuration } from "../../domain/plan";
import type TaskTimePlugin from "../../main";

/** A single selection, independent of the pane's persistent Paint gesture. */
export function pickCategory(plugin: TaskTimePlugin, rules: ActivityColor[], day: string,
  start: number, duration: number, openEditor: (event: boolean, title: string) => void, clearPreview: () => void) {
  showPicker(plugin, rules, { day, start, duration, openEditor, clearPreview });
}

type Slot = TimerSlot & { openEditor: (event: boolean, title: string) => void; clearPreview: () => void };
type Timer = { recording: Recording; preset?: { title: string; event?: boolean }; start: (name: string, event: boolean, limit: number, stopNext: boolean) => void };

export function showPicker(plugin: TaskTimePlugin, rules: ActivityColor[], choice: Slot | Timer) {
  const timer = "recording" in choice ? choice : undefined;
  const slot = "day" in choice ? choice : undefined;
  const picker = new Modal(plugin.app);
  // Let a synchronous handoff to the full editor claim the selection first.
  let release: (() => void) | undefined;
  picker.onClose = () => { release?.(); if (slot) queueMicrotask(slot.clearPreview); };
  const root = picker.contentEl;
  const mobile = mobileUI(root.ownerDocument);
  root.addClass("tasktime-dialog");
  if (mobile) root.addClass("tasktime-quick-sheet");
  else {
    picker.modalEl.addClass("tasktime-quick-modal");
    root.addClass("tasktime-quick-desktop");
  }
  picker.setTitle(timer ? "Start activity timer" : "Choose a category");
  const clock = (minute: number) => formatClock(minute, plugin.data.clockFormat);
  const options = timer && timerOptions(root, plugin, timer.recording);
  if (slot) {
    const { day, start, duration } = slot;
    root.createEl("p", { text: [day, clock(start) + "–" + clock(start + duration), formatDuration(duration)].join(" · ") });
  }
  let event = timer?.preset?.event ?? (newEntryType(plugin.data) === "event");
  if (plugin.data.timedTaskFormat === "mixed") {
    new Setting(root).setName("Add as").addDropdown(dd => dd.addOption("task", "Task").addOption("event", "Event")
      .setValue(event ? "event" : "task").onChange(value => { event = value === "event"; }));
  }
  let title = timer?.preset?.title ?? "";
  new Setting(root).setName(timer && !rules.length ? "Title" : "Title (optional)").addText(field => {
    field.inputEl.setAttribute("aria-label", "Activity title");
    if (title) field.setValue(title);
    field.setPlaceholder(timer && !rules.length ? "Activity name" : "Use category name").onChange(value => { title = value.trim(); });
  });
  function begin(name: string) {
    if (!timer) return;
    if (!name) { new Notice("Enter a title or choose a category."); return; }
    const chosen = options?.();
    if (!chosen) return;
    picker.close();
    timer.start(name, event, chosen.limit, chosen.stopNext);
  }
  if (slot && plugin.data.activityTimerEnabled && !plugin.activityTimer.active &&
    currentFreeSlot(slot, plugin.timerSchedule(slot.day), new Date())) {
    const start = root.createEl("button", { cls: "tasktime-quick-timer", text: "Start timer now", type: "button" });
    start.onclick = () => {
      picker.close();
      plugin.activityTimer.quickAdd(title, event, slot);
    };
  }
  const toolbar = root.createDiv({ cls: "tasktime-quick-toolbar" });
  const hint = toolbar.createSpan({ cls: "tasktime-hint" });
  const arrange = toolbar.createEl("button", { text: "Customize", type: "button" });
  const parents = new Map(categoryTree(rules).flatMap(({ rule, children }) =>
    children.map(child => [child, categoryLabel(rule)] as const)));
  const search = rules.length > 12 ? toolbar.createEl("input", { type: "search", placeholder: "Find category",
    attr: { "aria-label": "Find category" } }) : undefined;
  const list = root.createDiv({ cls: "tasktime-category-picker" });
  const empty = search && root.createDiv({ cls: "tasktime-hint", text: "No matching categories", attr: { role: "status" } });
  function filter() {
    if (!search || search.hidden || !empty) return;
    const query = search.value.trim().toLowerCase();
    let count = 0;
    list.querySelectorAll("button").forEach(button => {
      button.hidden = !(button.textContent + " " + button.title).toLowerCase().includes(query);
      if (!button.hidden) count++;
    });
    empty.hidden = count > 0;
  }
  if (search) search.oninput = filter;
  if (!mobile) {
    const visible = () => Array.from(list.querySelectorAll<HTMLButtonElement>("button:not([hidden])"));
    if (search) search.onkeydown = e => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        visible()[0]?.focus();
      }
    };
    list.onkeydown = e => {
      if (list.classList.contains("is-ordering") || e.altKey || e.metaKey || e.ctrlKey) return;
      const buttons = visible();
      const index = buttons.findIndex(button => button === e.target);
      if (index < 0) return;
      const columns = list.ownerDocument.defaultView!.getComputedStyle(list).gridTemplateColumns.split(" ").length;
      const targets = new Map([["ArrowUp", index - columns], ["ArrowDown", index + columns],
        ["ArrowLeft", index - 1], ["ArrowRight", index + 1], ["Home", 0], ["End", buttons.length - 1]]);
      const target = targets.get(e.key);
      if (target === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      if (target < 0 && e.key === "ArrowUp") search?.focus();
      else buttons[target]?.focus();
    };
  }
  function option(host: HTMLElement, rule: ActivityColor) {
    const { tag, color } = rule;
    const defaultName = categoryTitle(rule);
    const button = host.createEl("button", { attr: { title: tag } });
    const label = button.createSpan({ text: categoryLabel(rule) });
    const parent = parents.get(rule);
    if (parent) {
      button.setAttribute("aria-label", parent + " / " + categoryLabel(rule));
      label.prepend(label.createEl("small", { text: parent }));
    }
    addCategoryIcon(button, rule.icon);
    button.style.setProperty("--tt-tint", color);
    button.onclick = () => {
      const name = title ? withCategory(title, tag, rules) : defaultName;
      if (timer) { begin(name); return; }
      picker.close();
      if (slot) void plugin.addActivity(slot.day, { name, start: slot.start, duration: slot.duration, plainBullet: event });
    };
  }
  const dock = mobile ? root.createDiv({ cls: "tasktime-quick-dock" }) : root;
  const actions = dock.createDiv();
  const draw = () => {
    const visible = quickCategories(rules, plugin.data.quickCategoryOrder, plugin.data.hiddenQuickCategories);
    hint.setText(!visible.length ? "No shortcuts shown. Choose Customize to restore them."
      : mobile ? "Tap to save" : "Choose a category to save immediately.");
    if (timer && visible.length) hint.setText("Choose a category to start immediately.");
    if (timer && !rules.length) { toolbar.remove(); list.remove(); }
    hint.hidden = visible.length > 12;
    if (search) search.hidden = !hint.hidden;
    if (empty) empty.hidden = true;
    arrange.hidden = false;
    actions.hidden = false;
    list.empty();
    list.removeClass("is-ordering");
    for (const rule of visible) option(list, rule);
    filter();
  };
  arrange.onclick = () => {
    actions.hidden = arrange.hidden = true;
    hint.hidden = false;
    if (search) search.hidden = true;
    if (empty) empty.hidden = true;
    if (mobile) root.addClass("is-arranging");
    hint.setText("Check shortcuts to show in Quick Add. Drag to reorder.");
    list.addClass("is-ordering");
    list.empty();
    const rows: HTMLElement[] = [];
    const ordered = quickCategories(rules, plugin.data.quickCategoryOrder);
    const initialOrder = ordered.slice();
    const shown = new Set(quickCategories(rules, [], plugin.data.hiddenQuickCategories));
    const summary = toolbar.createDiv({ cls: "tasktime-quick-summary" });
    const count = summary.createSpan({ attr: { role: "status" } });
    const bulk = summary.createEl("button", { type: "button" });
    const checks = new Map<ActivityColor, HTMLInputElement>();
    const update = () => {
      count.setText(shown.size + " of " + ordered.length + " shown");
      bulk.setText(shown.size === ordered.length ? "Hide all" : "Show all");
    };
    bulk.onclick = () => {
      const show = shown.size !== ordered.length;
      for (const [rule, check] of checks) {
        if (show) shown.add(rule);
        else shown.delete(rule);
        check.checked = show;
      }
      update();
    };
    update();
    for (const rule of ordered) {
      const row = list.createDiv({ cls: "tasktime-quick-row" });
      rows.push(row);
      const parent = parents.get(rule);
      const label = (parent ? parent + " / " : "") + categoryLabel(rule);
      const grip = orderHandle(row, row, () => rows, offset => {
        const from = rows.indexOf(row), to = from + offset;
        if (!rows[to]) return;
        ordered.splice(to, 0, ...ordered.splice(from, 1));
        rows.splice(to, 0, ...rows.splice(from, 1));
        list.insertBefore(row, rows[to + 1] ?? null);
      });
      grip.setAttribute("aria-label", "Reorder " + label);
      const choice = row.createEl("label");
      choice.style.setProperty("--tt-tint", rule.color);
      const check = choice.createEl("input", { type: "checkbox", attr: { "aria-label": "Show " + label + " in Quick Add" } });
      choice.createSpan({ text: label });
      check.checked = shown.has(rule);
      checks.set(rule, check);
      check.onchange = () => {
        if (check.checked) shown.add(rule);
        else shown.delete(rule);
        update();
      };
    }
    const footer = dock.createDiv({ cls: "tasktime-quick-toolbar" });
    const close = () => { summary.remove(); footer.remove(); root.removeClass("is-arranging"); draw(); arrange.focus(); };
    const save = async (tags: string[]) => {
      const previous = plugin.data.quickCategoryOrder;
      const previousHidden = plugin.data.hiddenQuickCategories;
      plugin.data.quickCategoryOrder = tags;
      plugin.data.hiddenQuickCategories = ordered.filter(rule => !shown.has(rule)).map(rule => rule.tag);
      footer.querySelectorAll("button").forEach(button => button.disabled = true);
      try {
        await plugin.persist();
        if (search) search.value = "";
        close();
      }
      catch {
        plugin.data.quickCategoryOrder = previous;
        plugin.data.hiddenQuickCategories = previousHidden;
        footer.querySelectorAll("button").forEach(button => button.disabled = false);
        new Notice("Could not save Quick Add shortcuts. Please try again.");
      }
    };
    footer.createEl("button", { text: "Use category order" }).onclick = () => void save([]);
    footer.createEl("button", { text: "Cancel" }).onclick = close;
    footer.createEl("button", { text: "Save changes", cls: "mod-cta" }).onclick = () => {
      const moved = ordered.some((rule, i) => rule !== initialOrder[i]);
      void save(moved ? ordered.map(rule => rule.tag) : plugin.data.quickCategoryOrder);
    };
  };
  draw();
  new Setting(actions).addButton(button => button.setButtonText("Cancel").onClick(() => picker.close()))
    .addButton(button => button.setButtonText(timer ? "Start timer" : "Open full dialog").onClick(() => {
      if (timer) { begin(title); return; }
      picker.close();
      slot?.openEditor(event, title);
    }));
  if (mobile) release = presentTaskSheet(picker, dock);
  picker.open();
}
