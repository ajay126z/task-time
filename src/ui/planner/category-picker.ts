import { timerLabels } from "../timer-labels";
import { timerOptions } from "../timer-options";
import { currentFreeSlot, type Recording, type TimerSlot } from "../../domain/activity-timer";
import { newEntryType } from "../../core/config";
import { addCategoryIcon } from "../category-icon";
import { mobileUI, presentTaskSheet } from "../mobile";
import { orderHandle } from "../category-order";
import { Modal, Notice, Platform, setIcon, Setting, type ButtonComponent } from "obsidian";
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
export type TimerSetup = {
  recording: Recording;
  start: (name: string, event: boolean, limit: number, stopNext: boolean, handoff: () => Modal | undefined) => void;
};

export function showPicker(plugin: TaskTimePlugin, rules: ActivityColor[], choice: Slot | TimerSetup) {
  let timer = "recording" in choice ? choice : undefined;
  const slot = "day" in choice ? choice : undefined;
  const picker = new Modal(plugin.app);
  // Let a synchronous handoff to the full editor claim the selection first.
  let release: (() => void) | undefined;
  let closed = false;
  const cleanup = () => {
    closed = true;
    release?.();
    if (slot) queueMicrotask(slot.clearPreview);
  };
  picker.onClose = cleanup;
  const handoff = () => {
    if (closed) return;
    cleanup();
    picker.containerEl.removeClass("tasktime-sheet-host");
    picker.modalEl.removeClass("tasktime-quick-modal", "tasktime-sheet");
    picker.contentEl.removeClass("tasktime-quick-sheet", "tasktime-quick-desktop", "is-arranging");
    return picker;
  };
  const root = picker.contentEl;
  const mobile = mobileUI(root.ownerDocument);
  root.addClass("tasktime-dialog");
  if (mobile) root.addClass("tasktime-quick-sheet");
  else {
    picker.modalEl.addClass("tasktime-quick-modal");
    root.addClass("tasktime-quick-desktop");
  }
  const switchable = slot && plugin.data.activityTimerEnabled && !plugin.activityTimer.active &&
    currentFreeSlot(slot, plugin.timerSchedule(slot.day), new Date());
  const heading = slot ? "Quick Add" : timerLabels.setup;
  picker.setTitle(heading);
  const clock = (minute: number) => formatClock(minute, plugin.data.clockFormat);
  const modes = switchable && root.createDiv({ cls: "tasktime-quick-modes",
    attr: { role: "group", "aria-label": "Activity mode" } });
  let schedule: HTMLElement | undefined;
  if (slot) {
    const { day, start, duration } = slot;
    schedule = root.createEl("p", { text: [day, clock(start) + "–" + clock(start + duration), formatDuration(duration)].join(" · ") });
  }
  let event = newEntryType(plugin.data) === "event";
  if (plugin.data.timedTaskFormat === "mixed") {
    new Setting(root).setClass("tasktime-primary-field").setName("Type").addDropdown(dd => dd.addOption("task", "Task").addOption("event", "Event")
      .setValue(event ? "event" : "task").onChange(value => { event = value === "event"; }));
  }
  let title = "";
  let saveButton: ButtonComponent | undefined;
  const nameLabel = timer && !rules.length ? "Name" : "Name (Optional)";
  const nameRow = new Setting(root).setClass("tasktime-quick-activity").setName(nameLabel);
  nameRow.settingEl.addClass("tasktime-primary-field");
  nameRow.addText(field => {
    field.inputEl.setAttribute("aria-label", nameLabel);
    field.setPlaceholder(timer && !rules.length ? "Activity name" : "Use category name").onChange(value => {
      title = value.trim();
      saveButton?.setDisabled(!title);
    });
  });
  const fields = root.createDiv({ cls: "tasktime-quick-timer-options" });
  fields.hidden = !timer;
  let options = timer && timerOptions(fields, plugin, timer.recording);
  function begin(name: string) {
    if (!timer) return;
    if (!name) { new Notice(rules.length ? "Enter a name or choose a category." : "Enter an activity name."); return; }
    const chosen = options?.();
    if (!chosen) return;
    timer.start(name, event, chosen.limit, chosen.stopNext, handoff);
  }
  if (slot && modes && schedule) {
    const modeButton = (label: string, icon: string, pressed: boolean) => {
      const button = modes.createEl("button", { type: "button", attr: { "aria-pressed": String(pressed) } });
      setIcon(button.createSpan(), icon);
      button.createSpan({ text: label });
      return button;
    };
    const plan = modeButton("Schedule", "calendar-clock", true);
    const track = modeButton("Timer", "timer", false);
    const switchMode = (setup?: TimerSetup) => {
      if (closed) return;
      const panel = picker.modalEl;
      const before = panel.offsetHeight;
      timer = setup;
      plan.setAttribute("aria-pressed", String(!timer));
      track.setAttribute("aria-pressed", String(!!timer));
      schedule.hidden = !!timer;
      fields.hidden = !timer;
      fields.empty();
      options = timer && timerOptions(fields, plugin, timer.recording);
      submit.setButtonText(timer ? timerLabels.start : "Open editor");
      submit.buttonEl.toggleClass("mod-cta", !!timer);
      if (saveButton) saveButton.buttonEl.hidden = !!timer;
      footerActions.settingEl.toggleClass("tasktime-quick-actions", !timer);
      updateHint();
      const after = panel.offsetHeight;
      if (before !== after && panel.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
        panel.animate([{ height: before + "px" }, { height: after + "px" }], { duration: 150, easing: "ease-out" });
      }
    };
    plan.onclick = () => { if (timer) switchMode(); };
    track.onclick = async () => {
      if (closed || timer || root.inert) return;
      root.inert = actions.inert = true;
      try {
        await plugin.activityTimer.quickAdd(slot, switchMode);
      } catch {
        new Notice("Could not prepare the timer. Try again.");
      } finally {
        root.inert = actions.inert = false;
        if (!closed) track.focus({ preventScroll: true });
      }
    };
  }
  const toolbar = root.createDiv({ cls: "tasktime-quick-toolbar" });
  const hint = toolbar.createSpan({ cls: "tasktime-hint" });
  const arrange = toolbar.createEl("button", { text: "Customize", type: "button" });
  const parents = new Map(categoryTree(rules).map(({ rule, ancestors }) =>
    [rule, ancestors.map(categoryLabel).join(" / ")] as const));
  const search = rules.length > 12 ? toolbar.createEl("input", { type: "search", placeholder: "Find category",
    attr: { "aria-label": "Find category" } }) : undefined;
  toolbar.appendChild(arrange);
  const timerHelp = root.createDiv({ cls: "tasktime-quick-help", text: timerLabels.categoryStart });
  timerHelp.hidden = true;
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
  function identity(host: HTMLElement, rule: ActivityColor) {
    host.style.setProperty("--tt-tint", rule.color);
    const badge = host.createSpan({ cls: "tasktime-quick-badge", attr: { "aria-hidden": "true" } });
    addCategoryIcon(badge, rule.icon);
    const label = host.createSpan({ cls: "tasktime-quick-name", text: categoryLabel(rule) });
    const parent = parents.get(rule);
    if (parent) label.createEl("small", { text: parent });
  }
  function scheduleEntry(name: string) {
    if (!slot || closed || timer || root.inert || actions.hidden) return;
    if (!name) {
      nameRow.controlEl.querySelector("input")?.focus();
      new Notice("Enter an activity name or choose a category.");
      return;
    }
    picker.close();
    void plugin.addActivity(slot.day, { name, start: slot.start, duration: slot.duration, plainBullet: event });
  }
  function option(host: HTMLElement, rule: ActivityColor) {
    const { tag } = rule;
    const defaultName = categoryTitle(rule);
    const button = host.createEl("button", { attr: { title: tag } });
    identity(button, rule);
    const parent = parents.get(rule);
    if (parent) button.setAttribute("aria-label", parent + " / " + categoryLabel(rule));
    button.onclick = () => {
      const name = title ? withCategory(title, tag, rules) : defaultName;
      if (timer) { begin(name); return; }
      scheduleEntry(name);
    };
  }
  const dock = mobile ? root.createDiv({ cls: "tasktime-quick-dock" }) : root;
  const actions = dock.createDiv();
  const shortcuts = () => quickCategories(rules, plugin.data.quickCategoryOrder, plugin.data.hiddenQuickCategories);
  function updateHint() {
    const count = shortcuts().length;
    hint.setText(!count ? "No shortcuts shown. Choose Customize to restore them."
      : timer ? timerLabels.categoryStart : "Choose a category to save.");
    hint.hidden = count > 12;
    if (search) {
      search.hidden = !hint.hidden;
      timerHelp.hidden = !timer || !hint.hidden;
    }
  }
  const draw = () => {
    const visible = shortcuts();
    updateHint();
    if (timer && !rules.length) { toolbar.remove(); list.remove(); }
    if (empty) empty.hidden = true;
    arrange.hidden = false;
    actions.hidden = false;
    list.empty();
    list.removeClass("is-ordering");
    for (const rule of visible) option(list, rule);
    filter();
  };
  arrange.onclick = () => {
    timerHelp.hidden = true;
    actions.hidden = arrange.hidden = true;
    hint.hidden = false;
    if (search) search.hidden = true;
    if (empty) empty.hidden = true;
    root.addClass("is-arranging");
    picker.setTitle("Customize Quick Add");
    hint.setText("Check categories to show them. Drag a grip or choose a position to reorder.");
    list.addClass("is-ordering");
    list.empty();
    const rows: HTMLElement[] = [];
    const ordered = quickCategories(rules, plugin.data.quickCategoryOrder);
    const initialOrder = ordered.slice();
    let useDefault = false;
    const positions = new Map<ActivityColor, HTMLSelectElement>();
    const shown = new Set(quickCategories(rules, [], plugin.data.hiddenQuickCategories));
    const summary = toolbar.createDiv({ cls: "tasktime-quick-summary" });
    const count = summary.createSpan({ attr: { role: "status" } });
    const bulk = summary.createEl("button", { type: "button" });
    const checks = new Map<ActivityColor, HTMLInputElement>();
    const update = () => {
      count.setText(shown.size + " shown · " + (ordered.length - shown.size) + " hidden");
      let rank = 0;
      for (const rule of ordered) {
        const position = positions.get(rule);
        if (!position) continue;
        position.hidden = !shown.has(rule);
        if (position.hidden) continue;
        if (position.length !== shown.size) {
          position.empty();
          for (let i = 1; i <= shown.size; i++) position.createEl("option", { text: String(i) });
        }
        position.value = String(++rank);
      }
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
    for (const rule of ordered) {
      const row = list.createDiv({ cls: "tasktime-quick-row" });
      rows.push(row);
      const parent = parents.get(rule);
      const label = (parent ? parent + " / " : "") + categoryLabel(rule);
      const move = (offset: number) => {
        const from = rows.indexOf(row), to = from + offset;
        if (!rows[to]) return;
        ordered.splice(to, 0, ...ordered.splice(from, 1));
        rows.splice(to, 0, ...rows.splice(from, 1));
        list.insertBefore(row, rows[to + 1] ?? null);
        useDefault = false;
        update();
        row.scrollIntoView({ block: "nearest" });
      };
      const grip = orderHandle(row, row, () => rows, move);
      grip.setAttribute("aria-label", "Reorder " + label);
      const position = row.createEl("select", { cls: "tasktime-quick-position", attr: { "aria-label": "Position of " + label } });
      positions.set(rule, position);
      position.onchange = () => {
        const target = ordered.filter(item => shown.has(item))[position.selectedIndex];
        if (target && target !== rule) move(ordered.indexOf(target) - ordered.indexOf(rule));
        position.focus({ preventScroll: true });
      };
      const choice = row.createEl("label");
      const check = choice.createEl("input", { type: "checkbox", attr: { "aria-label": "Show " + label + " in Quick Add" } });
      identity(choice, rule);
      check.checked = shown.has(rule);
      checks.set(rule, check);
      check.onchange = () => {
        if (check.checked) shown.add(rule);
        else shown.delete(rule);
        update();
      };
    }
    update();
    list.scrollTop = root.scrollTop = 0;
    const footer = dock.createDiv({ cls: "tasktime-quick-toolbar tasktime-quick-footer" });
    const close = () => {
      summary.remove();
      footer.remove();
      root.removeClass("is-arranging");
      picker.setTitle(heading);
      draw();
      arrange.focus();
    };
    const save = async (tags: string[]) => {
      const previous = plugin.data.quickCategoryOrder;
      const previousHidden = plugin.data.hiddenQuickCategories;
      // Keep out-of-depth shortcuts in their saved slots when arranging visible ones.
      const available = new Set(rules.flatMap(rule => [rule.tag, ...rule.pendingTags ?? []]).map(tag => tag.toLowerCase()));
      const unavailable = (tag: string) => !available.has(tag.toLowerCase());
      const hidden = previousHidden.filter(unavailable);
      const next = [...tags];
      if (tags.length && tags !== previous) {
        for (const [i, tag] of previous.entries()) if (unavailable(tag)) next.splice(i, 0, tag);
      }
      plugin.data.quickCategoryOrder = next;
      plugin.data.hiddenQuickCategories = [...hidden, ...ordered.filter(rule => !shown.has(rule)).map(rule => rule.tag)];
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
    footer.createEl("button", { text: "Use category order" }).onclick = () => {
      const byRule = new Map(ordered.map((rule, index) => [rule, rows[index]]));
      ordered.splice(0, ordered.length, ...quickCategories(rules, []));
      rows.splice(0, rows.length, ...ordered.map(rule => byRule.get(rule)!));
      list.append(...rows);
      useDefault = true;
      update();
      list.scrollTop = root.scrollTop = 0;
    };
    footer.createEl("button", { text: "Cancel" }).onclick = close;
    footer.createEl("button", { text: "Save changes", cls: "mod-cta" }).onclick = () => {
      const moved = ordered.some((rule, i) => rule !== initialOrder[i]);
      void save(useDefault ? [] : moved ? ordered.map(rule => rule.tag) : plugin.data.quickCategoryOrder);
    };
  };
  draw();
  let submit: ButtonComponent;
  const footerActions = new Setting(actions).addButton(button => button.setButtonText("Cancel").onClick(() => picker.close()))
    .addButton(button => {
      submit = button;
      if (timer) button.setCta();
      button.setButtonText(timer ? timerLabels.start : "Open editor").onClick(() => {
        if (timer) { begin(title); return; }
        picker.close();
        slot?.openEditor(event, title);
      });
    });
  if (slot) {
    footerActions.settingEl.addClass("tasktime-quick-actions");
    footerActions.addButton(button => {
      saveButton = button;
      button.setButtonText("Save").setCta().setDisabled(!title).onClick(() => scheduleEntry(title));
      if (!mobile) button.buttonEl.dataset.shortcut = Platform.isMacOS ? "⌘ Enter" : "Ctrl + Enter";
      button.buttonEl.setAttribute("aria-keyshortcuts", "Meta+Enter Control+Enter");
      button.buttonEl.title = "Save without adding a category";
    });
    // The mobile footer sits outside the scrolling content when the keyboard opens.
    picker.modalEl.addEventListener("keydown", e => {
      if (closed || timer || actions.hidden || root.inert || e.isComposing || e.defaultPrevented ||
          e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) scheduleEntry(title);
    });
  }
  if (mobile) release = presentTaskSheet(picker, dock);
  picker.open();
  nameRow.controlEl.querySelector("input")?.focus({ preventScroll: true });
}
