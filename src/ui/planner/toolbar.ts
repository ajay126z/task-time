import { viewBlockDuration } from "../../core/config";
import { iconButton } from "./icon-button";
import { DAY_DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM } from "../calendar/zoom";
import { setIcon, setTooltip } from "obsidian";
import { visibleWeekDays, weekStart } from "../../domain/weekly";
import { renderPeriodNav } from "./period-nav";
import type { PlannerContext } from "./context";
type ToolbarContext = Pick<PlannerContext, "mode" | "monthListJump" | "captureSpan" | "centerTimeline" | "syncVisible" | "render" | "hideAllDay" | "plugin" | "showTasks" | "date" | "weekScroll" | "focusNow" | "zoom" | "setZoom" | "selectDate">;

const layouts = {
  circle: { name: "Clock", icon: "clock" },
  vertical: { name: "Vertical", icon: "columns-3" },
  horizontal: { name: "Horizontal", icon: "rows-3" },
  list: { name: "Tasks list", icon: "list" },
};

export function renderPlannerToolbar(context: ToolbarContext, root: HTMLElement, isToday: boolean) {
  const toolbar = root.createDiv({ cls: "tasktime-toolbar" });
  const days = context.mode === "week" ? visibleWeekDays(context.date, context.plugin.data) : [context.date];
  const selectedDate = days.includes(context.date) ? context.date : days[0];
  const views = toolbar.createDiv({ cls: "tasktime-nav tasktime-actions" });
  const tabs = views.createDiv({ cls: "tasktime-mode-switch", attr: { "aria-label": "Planner view", role: "group" } });
  for (const mode of ["day", "week", "month"] as const) {
    const button = tabs.createEl("button", { text: mode === "day" ? "Day" : mode === "week" ? "Week" : "Month", attr: { "aria-pressed": String(context.mode === mode) } });
    button.onclick = () => {
      if (context.mode === mode) return;
      context.mode = mode;
      context.monthListJump = true;
      context.captureSpan = undefined;
      context.centerTimeline = true;
      context.syncVisible();
      context.render();
    };
  }
  if (context.mode !== "month") {
    // Use the same compact sizing in both modes so the extra Week button
    // takes space from the spacer without shifting the shared controls.
    if (context.plugin.data.weeklyTasksEnabled) views.addClass("tasktime-weekly-enabled");
    views.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
    const picker = views.createDiv({ cls: "tasktime-layout-picker" });
    const symbol = picker.createSpan({ cls: "clickable-icon", attr: { "aria-hidden": "true" } });
    const layout = picker.createEl("select", { attr: { "aria-label": "Schedule layout" } });
    const data = context.plugin.data;
    const options: (keyof typeof layouts)[] = context.mode === "day" ? ["circle", "vertical"]
      : data.enableWeekHorizontal ? ["vertical", "horizontal", "list"] : ["vertical", "list"];
    for (const value of options) layout.createEl("option", { value, text: layouts[value].name });
    const selected = context.mode === "day" ? data.dayLayout
      : data.weekLayout === "horizontal" && !data.enableWeekHorizontal ? "vertical" : data.weekLayout;
    layout.value = selected;
    setIcon(symbol, layouts[selected].icon);
    setTooltip(picker, `Schedule layout · ${layouts[selected].name}`);
    layout.onchange = () => {
      if (context.mode === "day") context.plugin.data.dayLayout = layout.value as "circle" | "vertical";
      else context.plugin.data.weekLayout = layout.value as "horizontal" | "vertical" | "list";
      context.weekScroll = null; context.centerTimeline = true;
      void context.plugin.persist();
    };
  }
  views.createDiv({ cls: "tasktime-spacer" });
  const hasTimeline = context.mode === "day" || (context.mode === "week" && context.plugin.data.weekLayout !== "list");
  if (context.mode === "week" && context.plugin.data.weeklyTasksEnabled) {
    const data = context.plugin.data;
    const weekly = iconButton(views, "calendar-check", data.hideWeeklyNoteTasks ? "Show Weekly Tasks" : "Hide Weekly Tasks", () => {
      data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks;
      context.render();
      void context.plugin.persist();
    });
    weekly.setAttribute("aria-expanded", String(!data.hideWeeklyNoteTasks));
  }
  if (context.mode !== "month") {
    const toggle = iconButton(views, "sun", context.hideAllDay ? "Show all-day tasks" : "Hide all-day tasks", () => {
      context.hideAllDay = !context.hideAllDay;
      context.render();
      void context.plugin.persist();
    });
    toggle.setAttribute("aria-expanded", String(!context.hideAllDay));
  }
  if (hasTimeline) {
    const tasks = iconButton(views, "list-checks", context.showTasks ? "Hide tasks list" : "Show tasks list", () => {
      context.showTasks = !context.showTasks;
      context.render();
      void context.plugin.persist();
    });
    tasks.setAttribute("aria-expanded", String(context.showTasks));
  }
  const data = context.plugin.data;
  const monthTimer = context.mode === "month" && data.timeBlocksFollowTimer && !!viewBlockDuration(data, "month");
  if (data.dayHoursEnabled && (hasTimeline || monthTimer)) {
    const action = monthTimer
      ? (data.hideOutsideHours ? "Count all 24 hours per day" : "Count configured day hours only")
      : (data.hideOutsideHours ? "Show hours outside day hours" : "Hide hours outside day hours");
    const hours = iconButton(views, "timer", action, () => {
      data.hideOutsideHours = !data.hideOutsideHours;
      context.centerTimeline = true;
      context.render();
      void context.plugin.persist();
    });
    hours.addClass("tasktime-hours-toggle");
    hours.setAttribute("aria-label", monthTimer ? "Count day hours only" : "Day hours only");
    hours.setAttribute("aria-pressed", String(data.hideOutsideHours));
  }
  if (context.mode !== "month" || (monthTimer && data.dayHoursEnabled)) views.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  if (context.mode !== "week") {
    iconButton(views, "file-text", "Open selected Daily Note", () => void context.plugin.openDailyNote(context.date));
  } else if (context.plugin.data.weeklyTasksEnabled) {
    iconButton(views, "file-text", "Open weekly note", () => void context.plugin.openWeeklyNote(weekStart(context.date, context.plugin.data.weekStartsOn)));
  }
  iconButton(views, "plus", "Add task", () => context.plugin.openTaskFromList(context.mode === "week" ? selectedDate : context.date)).addClass("tasktime-add");

  const tools = toolbar.createDiv({ cls: "tasktime-nav tasktime-tools-row" });
  renderPeriodNav(context, tools, selectedDate, isToday);
  const zoomTools = tools.createDiv({ cls: "tasktime-nav tasktime-zoom-controls", attr: { "aria-label": "Schedule zoom" } });
  if (!hasTimeline) zoomTools.classList.toggle("tasktime-display-none", true);
  const baseline = context.mode === "day" ? DAY_DEFAULT_ZOOM : 1;
  const less = zoomTools.createEl("button", { text: "−", attr: { "aria-label": "Zoom out" } });
  less.disabled = context.zoom <= MIN_ZOOM; less.onclick = () => context.setZoom(context.zoom / 1.25);
  const reset = zoomTools.createEl("button", { text: `${Math.round(context.zoom / baseline * 100)}%`, attr: { "aria-label": "Reset zoom to 100%", title: "Reset zoom · pinch or Ctrl/Command + scroll to zoom" } });
  reset.onclick = () => context.setZoom(baseline);
  const moreZoom = zoomTools.createEl("button", { text: "+", attr: { "aria-label": "Zoom in" } });
  moreZoom.disabled = context.zoom >= MAX_ZOOM; moreZoom.onclick = () => context.setZoom(context.zoom * 1.25);
}
