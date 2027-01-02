import { timerLabels } from "../timer-labels";
import { timerOptions } from "../timer-options";
import { currentFreeSlot, type Recording, type TimerSlot } from "../../domain/activity-timer";
import { newEntryType } from "../../core/config";
import { categoryBrowser } from "./category-browser";
import { mobileUI, pinSearch, presentTaskSheet } from "../mobile";
import { orderHandle } from "../category-order";
import { Modal, Notice, Platform, setIcon, Setting, type ButtonComponent } from "obsidian";
import type { ActivityColor } from "../../core/types";
import { categoryLabel, quickCategories, withCategory } from "../../domain/activity-colors";
import { categoryTitle } from "../../domain/block-paint";
import { formatClock, formatDuration } from "../../domain/plan";
import { NoteLinkSuggest } from "../note-link-suggest";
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
  let suggest: NoteLinkSuggest | undefined;
  const cleanup = () => {
    suggest?.destroy();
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
    const update = (value: string) => {
      title = value.trim();
      saveButton?.setDisabled(!title);
    };
    field.setPlaceholder(timer && !rules.length ? "Activity name" : "Use category name").onChange(update);
    suggest = new NoteLinkSuggest(plugin.app, field.inputEl, update, () => slot ? plugin.notePath(slot.day) : "");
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
  const mobileSearch = mobile && rules.length > 0;
  const browser = mobileSearch ? root.createDiv({ cls: "tasktime-mobile-categories" }) : root;
  const { search, toolbar, nav, list, empty, parents, matches, identity, renderChoices, showFavorites } =
    categoryBrowser(browser, rules, plugin.data, rule => {
      const name = title ? withCategory(title, rule.tag, rules) : categoryTitle(rule);
      if (timer) begin(name);
      else scheduleEntry(name);
    });
  const arrange = toolbar.createEl("button", { text: "Customize", type: "button" });
  const timerHelp = root.createDiv({ cls: "tasktime-quick-help", text: timerLabels.categoryStart });
  list.before(timerHelp);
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
  const dock = mobile ? root.createDiv({ cls: "tasktime-quick-dock" }) : root;
  const actions = dock.createDiv();
  function updateHint() {
    timerHelp.hidden = !timer || !rules.length;
  }
  const draw = () => {
    updateHint();
    toolbar.hidden = nav.hidden = !rules.length;
    arrange.hidden = false;
    actions.hidden = false;
    list.removeClass("is-ordering");
    renderChoices();
  };
  arrange.onclick = () => {
    const priorQuery = search.value;
    const onkey = search.onkeydown;
    search.value = "";
    timerHelp.hidden = nav.hidden = actions.hidden = arrange.hidden = empty.hidden = true;
    root.addClass("is-arranging");
    picker.setTitle("Customize Quick Add");
    list.removeClass("is-browsing");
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
    const favorites = list.createDiv({ cls: "tasktime-quick-group", text: "Favorites" });
    const others = list.createDiv({ cls: "tasktime-quick-group", text: "Other categories" });
    const favoriteRows = () => rows.filter((row, i) => shown.has(ordered[i]) && !row.hidden);
    const update = () => {
      const query = search.value.trim();
      count.setText(shown.size + " of " + ordered.length + " favorites");
      let rank = 0;
      const groups: HTMLElement[][] = [[], []];
      for (const [i, rule] of ordered.entries()) {
        const position = positions.get(rule)!;
        const row = rows[i];
        const favorite = shown.has(rule);
        row.hidden = !matches(rule, query);
        groups[favorite ? 0 : 1].push(row);
        position.hidden = !favorite || !!query;
        row.querySelector("button")!.hidden = position.hidden;
        if (position.hidden) continue;
        if (position.length !== shown.size) {
          position.empty();
          for (let i = 1; i <= shown.size; i++) position.createEl("option", { text: String(i) });
        }
        position.value = String(++rank);
      }
      favorites.hidden = groups[0].every(row => row.hidden);
      others.hidden = groups[1].every(row => row.hidden);
      empty.hidden = !favorites.hidden || !others.hidden;
      empty.setText("No matching categories");
      list.append(favorites, ...groups[0], others, ...groups[1]);
      bulk.setText(shown.size ? "Remove all" : "Add all");
      bulk.hidden = !!query;
    };
    search.oninput = () => {
      update();
      list.scrollTop = 0;
    };
    search.onkeydown = null;
    bulk.onclick = () => {
      const show = !shown.size;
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
        const peers = favoriteRows();
        const from = rows.indexOf(row), to = rows.indexOf(peers[peers.indexOf(row) + offset]);
        if (to < 0) return;
        ordered.splice(to, 0, ...ordered.splice(from, 1));
        rows.splice(to, 0, ...rows.splice(from, 1));
        useDefault = false;
        update();
        row.scrollIntoView({ block: "nearest" });
      };
      const grip = orderHandle(row, row, favoriteRows, move);
      grip.setAttribute("aria-label", "Reorder " + label);
      const position = row.createEl("select", { cls: "tasktime-quick-position", attr: { "aria-label": "Position of " + label } });
      positions.set(rule, position);
      position.onchange = () => {
        move(position.selectedIndex - favoriteRows().indexOf(row));
        position.focus({ preventScroll: true });
      };
      const choice = row.createEl("label");
      const check = choice.createEl("input", { type: "checkbox", attr: { "aria-label": "Favorite " + label } });
      identity(choice, rule);
      setIcon(choice.createSpan({ cls: "tasktime-quick-star", attr: { "aria-hidden": "true" } }), "star");
      check.checked = shown.has(rule);
      checks.set(rule, check);
      check.onchange = () => {
        if (check.checked) shown.add(rule);
        else shown.delete(rule);
        update();
        check.focus({ preventScroll: true });
      };
    }
    update();
    list.scrollTop = root.scrollTop = 0;
    const footer = dock.createDiv({ cls: "tasktime-quick-toolbar tasktime-quick-footer" });
    const close = (saved = false) => {
      search.oninput = renderChoices;
      search.onkeydown = onkey;
      search.value = saved ? "" : priorQuery;
      if (saved) showFavorites();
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
        close(true);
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
      useDefault = true;
      update();
      list.scrollTop = root.scrollTop = 0;
    };
    footer.createEl("button", { text: "Cancel" }).onclick = () => close();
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
  const initial = rules.length && plugin.data.quickAddFocus === "search" ? search : nameRow.controlEl.querySelector("input");
  if (mobile) release = presentTaskSheet(picker, dock, mobileSearch);
  if (mobileSearch && initial) {
    const host = picker.containerEl;
    host.addClass("tasktime-mobile-quick");
    const revealSearch = pinSearch(root, browser, search);
    const name = nameRow.controlEl.querySelector("input")!;
    const revealName = () => {
      if (closed || root.ownerDocument.activeElement !== name) return;
      const field = name.getBoundingClientRect(), form = root.getBoundingClientRect();
      if (field.top < form.top || field.bottom > form.bottom) {
        root.scrollTop += nameRow.settingEl.getBoundingClientRect().top - form.top - 8;
      }
    };
    name.addEventListener("focus", revealName);
    const viewport = root.ownerDocument.defaultView?.visualViewport;
    viewport?.addEventListener("resize", revealName);
    viewport?.addEventListener("scroll", revealName);
    initial.autofocus = true;
    const win = root.ownerDocument.defaultView!;
    const finish = release;
    let frame = 0;
    let interacted = false;
    const stop = () => { interacted = true; };
    for (const type of ["pointerdown", "keydown", "input"]) host.addEventListener(type, stop, true);
    const settle = () => {
      if (closed || interacted || !root.isConnected || root.inert) return;
      const active = root.ownerDocument.activeElement;
      if (active !== initial && (active === root.ownerDocument.body || host.contains(active))) {
        initial.focus({ preventScroll: true });
      }
      if (root.ownerDocument.activeElement === search) revealSearch();
      else revealName();
    };
    picker.open();
    initial.focus({ preventScroll: true });
    frame = win.requestAnimationFrame(settle);
    const timerId = win.setTimeout(settle, 300);
    release = () => {
      viewport?.removeEventListener("resize", revealName);
      viewport?.removeEventListener("scroll", revealName);
      name.removeEventListener("focus", revealName);
      win.cancelAnimationFrame(frame);
      win.clearTimeout(timerId);
      for (const type of ["pointerdown", "keydown", "input"]) host.removeEventListener(type, stop, true);
      host.removeClass("tasktime-mobile-quick");
      finish?.();
    };
    return;
  }
  picker.open();
  initial?.focus({ preventScroll: true });
}
