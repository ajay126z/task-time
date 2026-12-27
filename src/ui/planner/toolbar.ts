import { renderVisibilityControls } from "./visibility";
import { iconButton } from "./icon-button";
import { DAY_DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM } from "../calendar/zoom";
import { setIcon, setTooltip } from "obsidian";
import { weekStart } from "../../domain/weekly";
import { renderPeriodNav } from "./period-nav";
import type { PlannerContext } from "./context";
type ToolbarContext = Pick<PlannerContext, "screen" | "displayedDays" | "mode" | "monthListJump" | "captureSpan" | "centerTimeline" | "syncVisible" | "render" | "hideAllDay" | "plugin" | "showTasks" | "date" | "weekScroll" | "focusNow" | "zoom" | "setZoom" | "selectDate">;

const layouts = {
  blocks: { name: "Blocks", icon: "layout-grid" },
  circle: { name: "Clock", icon: "clock" },
  vertical: { name: "Vertical", icon: "columns-3" },
  horizontal: { name: "Horizontal", icon: "rows-3" },
  list: { name: "Tasks list", icon: "list" },
};

export function renderPlannerToolbar(context: ToolbarContext, root: HTMLElement, isToday: boolean) {
  const toolbar = root.createDiv({ cls: "tasktime-toolbar" });
  const days = context.mode === "week" ? context.displayedDays : [context.date];
  const selectedDate = days.includes(context.date) ? context.date : days[0];
  const views = toolbar.createDiv({ cls: "tasktime-nav tasktime-actions", attr: { role: "group", "aria-label": "Planner views and actions" } });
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
    const options: (keyof typeof layouts)[] = context.mode === "day" ? ["circle", "vertical", "blocks"]
      : data.enableWeekHorizontal ? ["vertical", "horizontal", "blocks", "list"] : ["vertical", "blocks", "list"];
    for (const value of options) layout.createEl("option", { value, text: layouts[value].name });
    const selected = context.mode === "day" ? data.dayLayout
      : data.weekLayout === "horizontal" && !data.enableWeekHorizontal ? "vertical" : data.weekLayout;
    layout.value = selected;
    setIcon(symbol, layouts[selected].icon);
    setTooltip(picker, `Schedule layout · ${layouts[selected].name}`);
    layout.onchange = () => {
      if (context.mode === "day") context.plugin.data.dayLayout = layout.value as typeof data.dayLayout;
      else context.plugin.data.weekLayout = layout.value as typeof data.weekLayout;
      context.weekScroll = null; context.centerTimeline = true;
      void context.plugin.persist();
    };
  }
  views.createDiv({ cls: "tasktime-spacer" });
  const hasTimeline = context.mode === "day" || (context.mode === "week" && context.plugin.data.weekLayout !== "list");
  renderVisibilityControls(views, context, hasTimeline);
  if (context.plugin.canUndoSchedule) iconButton(views, "undo-2", "Undo last schedule change", () => void context.plugin.undoSchedule());
  if (context.mode !== "week") {
    iconButton(views, "file-text", "Open selected Daily Note", () => void context.plugin.openDailyNote(context.date));
  } else if (context.plugin.data.weeklyTasksEnabled) {
    iconButton(views, "file-text", "Open weekly note", () => void context.plugin.openWeeklyNote(weekStart(days[0], context.plugin.data.weekStartsOn)));
  }
  iconButton(views, "plus", "Add task", () => context.plugin.openTaskFromList(context.mode === "week" ? selectedDate : context.date)).addClass("tasktime-add");

  const tools = toolbar.createDiv({ cls: "tasktime-nav tasktime-tools-row", attr: { role: "group", "aria-label": "Date and zoom" } });
  if (context.screen) iconButton(tools, "chevron-down", "Show planner toolbar",
    () => root.removeClass("tasktime-nav-folded")).addClass("tasktime-nav-restore");
  renderPeriodNav(context, tools, selectedDate, isToday);
  const zoomTools = tools.createDiv({ cls: "tasktime-nav tasktime-zoom-controls", attr: { role: "group", "aria-label": "Schedule zoom" } });
  if (!hasTimeline) zoomTools.classList.toggle("tasktime-display-none", true);
  const baseline = context.mode === "day" ? DAY_DEFAULT_ZOOM : 1;
  const less = zoomTools.createEl("button", { text: "−", attr: { "aria-label": "Zoom out" } });
  less.disabled = context.zoom <= MIN_ZOOM; less.onclick = () => context.setZoom(context.zoom / 1.25);
  const reset = zoomTools.createEl("button", { text: `${Math.round(context.zoom / baseline * 100)}%`, attr: { "aria-label": "Reset zoom to 100%", title: "Reset zoom · pinch or Ctrl/Command + scroll to zoom" } });
  reset.setAttribute("data-zoomed", String(context.zoom !== baseline));
  reset.onclick = reset.ondblclick = () => context.setZoom(baseline);
  const moreZoom = zoomTools.createEl("button", { text: "+", attr: { "aria-label": "Zoom in" } });
  moreZoom.disabled = context.zoom >= MAX_ZOOM; moreZoom.onclick = () => context.setZoom(context.zoom * 1.25);
}
