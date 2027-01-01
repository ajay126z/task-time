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
  const options: Option[] = [];
  function add(title: string, icon: string, checked: boolean, change: () => void, tooltip?: string) {
    const toggle = () => {
      change();
      // Mobile menus refresh through persist(), after the selection is dispatched.
      if (parent) context.render();
      void plugin.persist();
    };
    options.push({ title, icon, checked, toggle });
    const label = title === "Weekly Tasks" ? title : title.toLowerCase();
    if (!parent) return;
    const button = iconButton(parent, icon, tooltip ?? `${checked ? "Hide" : "Show"} ${label}`, toggle);
    button.addClass("tasktime-visibility-shortcut");
    if (!tooltip) button.setAttribute("aria-expanded", String(checked));
    return button;
  }

  if (data.activityTimerEnabled || plugin.activityTimer?.active) {
    const title = timerLabels.feature;
    const icon = "circle-play";
    const toggle = () => plugin.activityTimer.open();
    options.push({ title, icon, toggle });
    if (parent) iconButton(parent, icon, title, toggle).addClass("tasktime-visibility-shortcut");
  }
  if (mode === "cycle" && data.cycleEnabled && data.timeInsightsEnabled && context.insights) {
    const insights = context.insights;
    const toggle = () => insights.toggle();
    options.push({ title: "Time insights", icon: "chart-column", checked: insights.open, toggle });
    if (parent) {
      const button = iconButton(parent, "chart-column", "Time insights", toggle);
      button.addClass("tasktime-visibility-shortcut");
      button.setAttribute("aria-pressed", String(insights.open));
      button.setAttribute("data-tt-nav", "insights");
    }
    if (insights.open) return options;
  }
  if (mode === "cycle") {
    if (data.dayHoursEnabled && data.cycleRange === "calendar") {
      const hours = add("Count day hours only", "timer", data.hideOutsideHours, () => {
        data.hideOutsideHours = !data.hideOutsideHours;
      }, data.hideOutsideHours ? "Count all 24 hours per day" : "Count configured day hours only");
      hours?.addClass("tasktime-hours-toggle");
      hours?.setAttribute("aria-label", "Count day hours only");
      hours?.setAttribute("aria-pressed", String(data.hideOutsideHours));
    }
    add("Details panel", "panel-right", !data.hideCyclePanel, () => { data.hideCyclePanel = !data.hideCyclePanel; });
    if (data.cyclePanelMode === "tasks" && data.weeklyTasksEnabled) add("Weekly Tasks", "calendar-check", !data.hideWeeklyNoteTasks, () => { data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks; });
    add("Include weekends", "calendar-days", !data.excludeCycleWeekends, () => { data.excludeCycleWeekends = !data.excludeCycleWeekends; },
      data.excludeCycleWeekends ? "Include weekends in Cycle totals" : "Exclude weekends from Cycle totals");
    if (data.timeBlocksEnabled) {
      add("Cycle blocks", "blocks", data.showCycleBlocks, () => { data.showCycleBlocks = !data.showCycleBlocks; })
        ?.addClass("tasktime-blocks-toggle");
    }
    return options;
  }
  if (mode === "week" && data.weeklyTasksEnabled) {
    add("Weekly Tasks", "calendar-check", !data.hideWeeklyNoteTasks, () => { data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks; });
  }
  add("All-day tasks", "sun", !context.hideAllDay, () => { context.hideAllDay = !context.hideAllDay; });
  if (hasTimeline) {
    const blocks = (mode === "day" ? data.dayLayout : data.weekLayout) === "blocks";
    if (blocks && !context.minimalBlocks) add("Paint", "paintbrush", data.showPaintButton, () => {
      data.showPaintButton = !data.showPaintButton;
    })?.addClass("tasktime-quick-toggle");
    if (mode !== "week" || parent) add("Tasks list", "list-checks", context.showTasks, () => { context.showTasks = !context.showTasks; });
  }
  if (!parent && !context.minimalBlocks && data.activityColorsEnabled && data.activityColors.length) {
    add("Show categories", "tags", data.showMobileActivityLegend, () => {
      data.showMobileActivityLegend = !data.showMobileActivityLegend;
    });
  }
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
    "tasktime", pinned, context.mode, context.date, context.minimalBlocks, context.plugin.canUndoSchedule,
    week && context.displayedDays, week && context.plugin.data.weekStartsOn,
    visibilityOptions(context).map(option => [option.title, option.checked]),
  ]);
}

export function populateViewOptions(menu: Menu, context: VisibilityContext, mobile: boolean, options = visibilityOptions(context)) {
  const { plugin } = context;
  const select = mobile ? oncePerOpening : (action: () => void) => action;
  if (mobile) {
    const week = context.mode === "week";
    const days = week ? context.displayedDays : [context.date];
    const selected = days.includes(context.date) ? context.date : days[0];
    menu.addItem(item => item.setTitle("Add task").setIcon("plus").onClick(select(() => plugin.openTaskFromList(selected))));
    if (!week) {
      menu.addItem(item => item.setTitle("Open daily note").setIcon("file-text").onClick(select(() => void plugin.openDailyNote(selected))));
    } else if (plugin.data.weeklyTasksEnabled) {
      const start = weekStart(days[0], plugin.data.weekStartsOn);
      menu.addItem(item => item.setTitle("Open weekly note").setIcon("file-text").onClick(select(() => void plugin.openWeeklyNote(start))));
    }
    menu.addSeparator();
  }
  for (const option of options) {
    menu.addItem(item => {
      item.setTitle(option.title).setIcon(option.icon);
      if (option.checked !== undefined) item.setChecked(option.checked);
      item.onClick(select(option.toggle));
    });
  }
  if (mobile && options.length) menu.addSeparator();
  if (mobile && plugin.canUndoSchedule) {
    menu.addItem(item => item.setTitle("Undo last schedule change").setIcon("undo-2").onClick(select(() => void plugin.undoSchedule())));
  }
  menu.addItem(item => item.setTitle("Open focus mode").setIcon("focus").onClick(select(() => plugin.openFocus())));
  const screen = context.screen;
  if (screen) menu.addItem(item => item.setTitle(screen.active ? "Exit full screen" : "Full screen")
    .setIcon(screen.active ? "minimize-2" : "maximize-2").onClick(select(() => screen.toggle())));
  if (mobile && context.inSidebar && !screen?.active) {
    menu.addItem(item => item.setTitle("Open in main pane").setIcon("panel-top").onClick(select(() => void plugin.openInMainPane())));
  }
}

export function renderVisibilityControls(parent: HTMLElement, context: VisibilityContext, mobile: boolean) {
  parent.setAttribute("data-view-options", context.plugin.data.desktopViewOptions);
  const options = mobile ? undefined : visibilityOptions(context, parent);
  if (!mobile && !options?.length && !context.screen) return;
  const populate = (menu: Menu) => populateViewOptions(menu, context, mobile, options);
  const trigger = iconButton(parent, "eye", "View options", () => showPlannerMenu(trigger, populate), !mobile);
  if (mobile) trigger.onclick = mobileMenuTrigger(trigger, context.contentEl, populate);
  trigger.addClass("tasktime-visibility-menu");
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  if (!mobile) parent.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
}
