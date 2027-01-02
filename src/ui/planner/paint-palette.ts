import { Modal, setIcon } from "obsidian";
import type { Activity, ActivityColor } from "../../core/types";
import { activityColor, categoryLabel, categoryParts, quickCategories, withCategory } from "../../domain/activity-colors";
import { paintChoices, paintName, type Brush, type PaintChoice } from "../../domain/block-paint";
import type { PlannerContext } from "./context";
import { enabledActivityColors } from "../activity-tint";
import { addCategoryIcon } from "../category-icon";
import { mobileUI, presentTaskSheet } from "../mobile";
import { categoryBrowser, choiceKeys } from "./category-browser";
import { iconButton } from "./icon-button";

function paintPicker(plugin: PlannerContext["plugin"], rules: ActivityColor[], entries: Activity[],
  select: (rule: ActivityColor) => void, reuse: (choice: PaintChoice) => void) {
  const modal = new Modal(plugin.app);
  const root = modal.contentEl;
  const mobile = mobileUI(root.ownerDocument);
  modal.setTitle("Paint activities");
  modal.modalEl.addClass("tasktime-paint-modal");
  root.addClass("tasktime-dialog", mobile ? "tasktime-quick-sheet" : "tasktime-quick-desktop");
  const tabs = root.createDiv({ cls: "tasktime-quick-modes" });
  tabs.hidden = !rules.length;
  const categories = tabs.createEl("button", { type: "button", text: "Categories" });
  const activities = tabs.createEl("button", { type: "button", text: "Activities" });
  const categoryPane = root.createDiv();
  const browser = categoryBrowser(categoryPane, rules, plugin.data, rule => {
    modal.close();
    select(rule);
  }, true);
  browser.renderChoices();
  const activityPane = root.createDiv();
  const search = activityPane.createEl("input", { type: "search", placeholder: "Search activities",
    attr: { "aria-label": "Search activities" } });
  const list = activityPane.createDiv({ cls: "tasktime-category-picker tasktime-paint-results" });
  const empty = activityPane.createDiv({ cls: "tasktime-hint", attr: { role: "status" } });
  choiceKeys(search, list);
  const choices = paintChoices(plugin.data, entries).map(choice => {
    const rule = activityColor(choice.name, rules);
    const label = categoryParts(choice.name, rules).name || (rule && categoryLabel(rule)) || choice.name;
    const path = rule && [browser.parents.get(rule), categoryLabel(rule)].filter(Boolean).join(" / ");
    const details = [path, choice.event ? "Event" : "Task"].filter(Boolean).join(" · ");
    return { choice, label, details, rule, keywords: (choice.name + " " + details).toLowerCase() };
  });
  function filter() {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    list.empty();
    for (const { choice, label, details, rule, keywords } of choices) {
      if (!words.every(word => keywords.includes(word))) continue;
      const button = list.createEl("button", { type: "button", attr: { title: choice.name } });
      if (rule) button.style.setProperty("--tt-tint", rule.color);
      const badge = button.createSpan({ cls: "tasktime-quick-badge" });
      if (!rule || !addCategoryIcon(badge, rule.icon)) setIcon(badge, choice.event ? "calendar" : "square-check");
      button.createSpan({ cls: "tasktime-quick-name", text: label }).createEl("small", { text: details });
      button.onclick = () => { modal.close(); reuse(choice); };
    }
    list.scrollTop = 0;
    empty.hidden = !!list.childElementCount;
    empty.setText(choices.length ? "No matching activities" : "No timed activities in this view.");
  }
  search.oninput = filter;
  const show = (reuse: boolean) => {
    categories.setAttribute("aria-pressed", String(!reuse));
    activities.setAttribute("aria-pressed", String(reuse));
    categoryPane.hidden = reuse;
    activityPane.hidden = !reuse;
    if (reuse) filter();
    return reuse ? search : browser.search;
  };
  categories.onclick = () => show(false).focus();
  activities.onclick = () => show(true).focus();
  const initial = show(!rules.length);
  if (mobile) {
    const actions = root.createDiv();
    actions.createEl("button", { text: "Cancel" }).onclick = () => modal.close();
    modal.containerEl.addClass("tasktime-mobile-quick");
    modal.onClose = presentTaskSheet(modal, actions, true);
  }
  modal.open();
  initial.focus({ preventScroll: true });
}

/** The brush belongs to this pane. Only a finished stroke enters the task service. */
export function paintPalette(root: HTMLElement, context: Pick<PlannerContext, "contentEl" | "brush" | "plugin" | "render" | "busy">,
  entries: Activity[]) {
  const { brush, plugin } = context;
  const data = plugin.data;
  if (!data.showPaintButton) {
    brush.open = false;
    return;
  }
  const label = "Paint activities";
  const panel = root.createDiv({ cls: "tasktime-paint", attr: { role: "group", "aria-label": label } });
  const row = panel.createDiv({ cls: "tasktime-paint-row" });
  if (!brush.open) {
    const open = row.createEl("button", { cls: "tasktime-paint-open", text: "Paint", attr: { "aria-label": label } });
    open.onclick = () => {
      if (context.busy) return;
      brush.open = true;
      context.render();
    };
    return;
  }
  const rules = enabledActivityColors(data) ?? [];
  if (!rules.some(rule => rule.tag === brush.tag)) brush.tag = undefined;
  const input = row.createEl("input", { cls: "tasktime-paint-name", attr: {
    type: "text", placeholder: "Name (Optional)", "aria-label": "Activity to paint",
  } });
  input.value = brush.name;
  if (data.timedTaskFormat !== "mixed") brush.event = data.timedTaskFormat === "bullet";
  const type = row.createEl("select", { attr: { "aria-label": "Paint as" } });
  type.createEl("option", { text: "Task", value: "task" });
  type.createEl("option", { text: "Event", value: "event" });
  type.hidden = data.timedTaskFormat !== "mixed";
  const trigger = row.createEl("button", { type: "button", cls: "tasktime-paint-search",
    attr: { "aria-haspopup": "dialog" } });
  function choose(rule: ActivityColor) {
    brush.tag = rule.tag;
    brush.name = input.value = withCategory(brush.name, "", rules);
    update();
  }
  trigger.onclick = () => paintPicker(plugin, rules, entries, choose, choice => {
    brush.tag = undefined;
    brush.name = input.value = choice.name;
    brush.event = choice.event;
    update();
  });
  const clear = iconButton(row, "eraser", "Clear brush", () => {
    brush.tag = undefined;
    brush.name = input.value = "";
    update();
  });
  clear.addClass("tasktime-paint-clear");
  const close = iconButton(row, "x", "Stop painting", () => {
    if (context.busy) return;
    brush.open = false;
    context.render();
  });
  close.addClass("tasktime-paint-close");
  const list = panel.createDiv({ cls: "tasktime-paint-choices" });
  const hint = panel.createDiv({ cls: "tasktime-paint-hint", attr: { role: "status" } });
  const favorites = quickCategories(rules, data.quickCategoryOrder, data.hiddenQuickCategories);
  const chips = new Map<HTMLButtonElement, ActivityColor | string>();
  for (const item of rules.length ? favorites : ["Work", "Meeting", "Break"]) {
    const rule = typeof item === "string" ? undefined : item;
    const name = typeof item === "string" ? item : categoryLabel(item);
    const button = list.createEl("button", { type: "button", attr: { title: rule?.tag ?? name } });
    if (rule) {
      button.style.setProperty("--tt-tint", rule.color);
      if (!addCategoryIcon(button, rule.icon)) button.createSpan({ cls: "tasktime-category-dot" });
    }
    button.createSpan({ text: name, cls: "tasktime-paint-label" });
    button.onclick = () => {
      if (rule) {
        if (button.getAttribute("aria-pressed") === "true") {
          brush.tag = undefined;
          brush.name = input.value = withCategory(brush.name, "", rules);
        } else return choose(rule);
      } else brush.name = input.value = name;
      update();
    };
    chips.set(button, item);
  }
  function update(initial = false) {
    // Opening a mobile sheet may resize the pane and replace the original controls.
    if (!initial && !panel.isConnected && context.contentEl.isConnected) { context.render(); return; }
    type.value = brush.event ? "event" : "task";
    const name = paintName(brush, rules);
    const active = activityColor(name, rules);
    for (const [button, item] of chips) {
      button.setAttribute("aria-pressed", String(typeof item === "string" ? name === item : item === active));
    }
    clear.hidden = !name;
    const caption = active ? categoryLabel(active) : rules.length ? "Category" : "Activities";
    trigger.empty();
    setIcon(trigger.createSpan(), "search");
    trigger.createSpan({ cls: "tasktime-paint-label", text: caption });
    trigger.title = active?.tag ?? "Search " + (rules.length ? "categories or activities" : "activities");
    trigger.setAttribute("aria-label", active ? "Change paint category · " + active.tag : trigger.title);
    trigger.toggleClass("is-active", !!active);
    root.style.setProperty("--tt-brush", active?.color ?? "var(--interactive-accent)");
    hint.textContent = name ? "Tap or drag free time to save " + name : "Pick an activity or type a title";
  }
  input.oninput = () => {
    brush.name = input.value;
    if (activityColor(brush.name, rules)) brush.tag = undefined;
    update();
  };
  type.onchange = () => { brush.event = type.value === "event"; update(); };
  update(true);
}

export async function saveStroke(brush: Brush, plugin: PlannerContext["plugin"], day: string, start: number, duration: number) {
  const name = paintName(brush, enabledActivityColors(plugin.data) ?? []);
  if (!brush.open || brush.saving || !name) return;
  brush.saving = true;
  try {
    return await plugin.addActivity(day, { name, start, duration, plainBullet: brush.event });
  } finally {
    brush.saving = false;
  }
}
