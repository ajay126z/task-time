import { timerLabels } from "../timer-labels";
import { weekStart } from "../../domain/weekly";
import type { Menu } from "obsidian";
import type { PlannerContext } from "./context";
import { iconButton, mobileMenuTrigger, oncePerOpening, showPlannerMenu } from "./icon-button";

type VisibilityContext = Pick<PlannerContext, "insights" | "inSidebar" | "date" | "displayedDays" | "minimalBlocks" | "contentEl" | "screen" | "mode" | "plugin" | "centerTimeline" | "render" | "hideAllDay" | "showTasks">;

interface Option {
  title: string;
  icon: string;
  checked?: boolean;
  toggle: () => void;
}

export function hasSchedule(context: VisibilityContext) {
  return context.mode === "day" || (context.mode === "week" && context.plugin.data.weekLayout !== "list");
}

/** Collect the same toggles for the pane menu, fallback menu and desktop shortcuts. */
function visibilityOptions(context: VisibilityContext, parent?: HTMLElement) {
  const hasTimeline = hasSchedule(context);
  const { mode, plugin } = context;
  const data = plugin.data;
  const tools: Option[] = [], view: Option[] = [], planning: Option[] = [];
  const options = [tools, view, planning];
  let section = view;
  function add(title: string, icon: string, checked: boolean, change: () => void, tooltip?: string) {
    const toggle = () => {
      change();
      // Mobile menus refresh through persist(), after the selection is dispatched.
      if (parent) context.render();
      void plugin.persist();
    };
    section.push({ title, icon, checked, toggle });
    const label = title === "Weekly tasks" ? "Weekly Tasks" : title.toLowerCase();
    // Day already has a dedicated checklist button beside zoom.
    if (!parent || (mode === "day" && title === "Task panel")) return;
    const button = iconButton(parent, icon, tooltip ?? `${checked ? "Hide" : "Show"} ${label}`, toggle);
    button.addClass("tasktime-visibility-shortcut");
    if (!tooltip) button.setAttribute("aria-expanded", String(checked));
    return button;
  }

  if (data.activityTimerEnabled || plugin.activityTimer?.active) {
    const title = () => plugin.activityTimer?.menuLabel ?? timerLabels.feature;
    const icon = "circle-play";
    const toggle = () => plugin.activityTimer.open();
    tools.push({ get title() { return title(); }, icon, toggle });
    if (parent) iconButton(parent, icon, title(), toggle).addClass("tasktime-visibility-shortcut");
  }
  const focus = () => plugin.openFocus();
  tools.push({ title: "Focus", icon: "focus", toggle: focus });
  if (parent) iconButton(parent, "focus", "Open focus mode", focus).addClass("tasktime-visibility-shortcut");
  if (context.minimalBlocks) return options;

  if (mode === "cycle" && data.cycleEnabled && data.timeInsightsEnabled && context.insights) {
    const insights = context.insights;
    const toggle = () => insights.toggle();
    view.push({ title: "Time insights", icon: "chart-column", checked: insights.open, toggle });
    if (parent) {
      const button = iconButton(parent, "chart-column", "Time insights", toggle);
      button.addClass("tasktime-visibility-shortcut");
      button.setAttribute("aria-pressed", String(insights.open));
      button.setAttribute("data-tt-nav", "insights");
    }
    if (insights.open) return options;
  }
  if (mode === "cycle") {
    add("Details panel", "panel-right", !data.hideCyclePanel, () => { data.hideCyclePanel = !data.hideCyclePanel; });
    if (!data.hideCyclePanel && data.cyclePanelMode === "tasks" && data.weeklyTasksEnabled) add("Weekly tasks", "calendar-check", !data.hideWeeklyNoteTasks, () => { data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks; });
    section = planning;
    if (data.dayHoursEnabled && data.cycleRange === "calendar") {
      const hours = add("Day hours only", "timer", data.hideOutsideHours, () => {
        data.hideOutsideHours = !data.hideOutsideHours;
      }, data.hideOutsideHours ? "Count all 24 hours per day" : "Count configured day hours only");
      hours?.addClass("tasktime-hours-toggle");
      hours?.setAttribute("aria-label", "Count day hours only");
      hours?.setAttribute("aria-pressed", String(data.hideOutsideHours));
    }
    add("Weekends", "calendar-days", !data.excludeCycleWeekends, () => { data.excludeCycleWeekends = !data.excludeCycleWeekends; },
      data.excludeCycleWeekends ? "Include weekends in Cycle totals" : "Exclude weekends from Cycle totals");
    if (data.timeBlocksEnabled) {
      add("Cycle blocks", "blocks", data.showCycleBlocks, () => { data.showCycleBlocks = !data.showCycleBlocks; })
        ?.addClass("tasktime-blocks-toggle");
    }
    return options;
  }
  if (mode === "week" && data.weeklyTasksEnabled) {
    add("Weekly tasks", "calendar-check", !data.hideWeeklyNoteTasks, () => { data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks; });
  }
  add("All-day tasks", "sun", !context.hideAllDay, () => { context.hideAllDay = !context.hideAllDay; });
  if (hasTimeline && (mode !== "week" || parent)) {
    add("Task panel", "list-checks", context.showTasks, () => { context.showTasks = !context.showTasks; });
  }
  if (mode === "day") {
    const layout = data.dayLayout;
    add("Now and Next", "list-start", data.nowNext[layout], () => { data.nowNext[layout] = !data.nowNext[layout]; });
  }
  if (!parent && data.activityColorsEnabled && data.activityColors.length) {
    add("Categories", "tags", data.showMobileActivityLegend, () => {
      data.showMobileActivityLegend = !data.showMobileActivityLegend;
    });
  }
  if (hasTimeline) {
    const blocks = (mode === "day" ? data.dayLayout : data.weekLayout) === "blocks";
    if (blocks) add("Paint tool", "paintbrush", data.showPaintButton, () => {
      data.showPaintButton = !data.showPaintButton;
    })?.addClass("tasktime-quick-toggle");
  }
  section = planning;
  if (data.dayHoursEnabled && hasTimeline) {
    const title = "Day hours only";
    const tooltip = data.hideOutsideHours ? "Show hours outside day hours" : "Hide hours outside day hours";
    const hours = add(title, "timer", data.hideOutsideHours, () => {
      data.hideOutsideHours = !data.hideOutsideHours;
      context.centerTimeline = true;
    }, tooltip);
    hours?.addClass("tasktime-hours-toggle");
    hours?.setAttribute("aria-label", title);
    hours?.setAttribute("aria-pressed", String(data.hideOutsideHours));
  }
  if (data.timeBlocksEnabled && data.blockDurations[mode]) {
    add("Time blocks", "blocks", !data.hideTimeBlocks[mode], () => {
      data.hideTimeBlocks[mode] = !data.hideTimeBlocks[mode];
    })?.addClass("tasktime-blocks-toggle");
  }
  return options;
}

/** Include captured note targets as well as visible items in the native menu cache key. */
export function paneMenuVersion(context: VisibilityContext, pinned?: boolean) {
  const week = context.mode === "week";
  return JSON.stringify([
    "tasktime", pinned, context.mode, context.date, context.mode === "day" && context.plugin.data.dayLayout, context.minimalBlocks, context.plugin.canUndoSchedule,
    week && context.displayedDays, week && context.plugin.data.weekStartsOn,
    visibilityOptions(context).map(group => group.map(option => [option.title, option.checked])),
  ]);
}

export function populateViewOptions(menu: Menu, context: VisibilityContext, mobile: boolean, options = visibilityOptions(context)) {
  const { plugin } = context;
  const actions: Option[] = [], workspace: Option[] = [];
  if (mobile) {
    const week = context.mode === "week";
    const days = week ? context.displayedDays : [context.date];
    const selected = days.includes(context.date) ? context.date : days[0];
    actions.push({ title: "Add task", icon: "plus", toggle: () => plugin.openTaskFromList(selected) });
    if (!week) {
      actions.push({ title: "Daily note", icon: "file-text", toggle: () => void plugin.openDailyNote(selected) });
    } else if (plugin.data.weeklyTasksEnabled) {
      const start = weekStart(days[0], plugin.data.weekStartsOn);
      actions.push({ title: "Weekly note", icon: "file-text", toggle: () => void plugin.openWeeklyNote(start) });
    }
    if (plugin.canUndoSchedule) actions.push({ title: "Undo schedule", icon: "undo-2", toggle: () => void plugin.undoSchedule() });
  }
  const screen = context.screen;
  if (screen) workspace.push({ title: screen.active ? "Exit full screen" : "Full screen",
    icon: screen.active ? "minimize-2" : "maximize-2", toggle: () => screen.toggle() });
  if (mobile && context.inSidebar && !screen?.active) {
    workspace.push({ title: "Main pane", icon: "panel-top", toggle: () => void plugin.openInMainPane() });
  }

  let populated = false;
  for (const group of [actions, ...options, workspace]) {
    if (!group.length) continue;
    if (populated) menu.addSeparator();
    populated = true;
    for (const option of group) {
      menu.addItem(item => {
        item.setTitle(option.title).setIcon(option.icon);
        if (option.checked !== undefined) item.setChecked(option.checked);
        item.onClick(mobile ? oncePerOpening(option.toggle) : option.toggle);
      });
    }
  }
}

export function renderVisibilityControls(parent: HTMLElement, context: VisibilityContext, mobile: boolean) {
  parent.setAttribute("data-view-options", context.plugin.data.desktopViewOptions);
  const options = mobile ? undefined : visibilityOptions(context, parent);
  const populate = (menu: Menu) => populateViewOptions(menu, context, mobile, options);
  const trigger = iconButton(parent, "eye", "View options", () => showPlannerMenu(trigger, populate), !mobile);
  if (mobile) trigger.onclick = mobileMenuTrigger(trigger, context.contentEl, populate);
  trigger.addClass("tasktime-visibility-menu");
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  if (!mobile) parent.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
}
