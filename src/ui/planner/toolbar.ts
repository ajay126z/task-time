import { setIcon, setTooltip } from "obsidian";
import { addDays, dateKey, parseKey } from "../../domain/plan";
import { shiftMonth } from "../calendar/month";
import type { PlannerContext } from "./context";
type ToolbarContext = Pick<PlannerContext, "mode" | "monthListJump" | "captureSpan" | "centerTimeline" | "syncVisible" | "render" | "hideWeekAllDay" | "plugin" | "showTasks" | "date" | "weekScroll" | "zoom" | "setZoom" | "selectDate">;

function navButton(nav: HTMLElement, icon: string, label: string, onClick: () => void) {
  const b = nav.createEl("button", { cls: "clickable-icon", attr: { "aria-label": label } });
  setIcon(b, icon);
  b.onclick = onClick;
  setTooltip(b, label);
  return b;
}

export function renderPlannerToolbar(context: ToolbarContext, root: HTMLElement, isToday: boolean) {
  const toolbar = root.createDiv({ cls: "tasktime-toolbar" });
  const views = toolbar.createDiv({ cls: "tasktime-nav" });
  const tabs = views.createDiv({ cls: "tasktime-mode-switch", attr: { "aria-label": "Planner view", role: "group" } });
  for (const mode of ["day", "week", "month"] as const) {
    const button = tabs.createEl("button", { text: mode === "day" ? "Day" : mode === "week" ? "Week" : "Month", attr: { "aria-pressed": String(context.mode === mode) } });
    button.onclick = () => {
      if (context.mode === mode) return;
      context.mode = mode; context.monthListJump = true; context.captureSpan = undefined; context.centerTimeline = true; context.syncVisible(); context.render();
    };
  }
  views.createDiv({ cls: "tasktime-spacer" });
  if (context.mode === "week") {
    const toggle = views.createEl("button", {
      text: context.hideWeekAllDay ? "Show all-day" : "Hide all-day",
      attr: { "aria-expanded": String(!context.hideWeekAllDay), "aria-label": "Toggle all-day tasks for the entire week" }
    });
    toggle.onclick = () => { context.hideWeekAllDay = !context.hideWeekAllDay; context.render(); };
  }
  if (context.mode !== "month" && !(context.mode === "week" && context.plugin.data.weekLayout === "list")) {
    const tasks = views.createEl("button", {
      text: context.showTasks ? "Hide tasks list" : "Show tasks list",
      attr: { "aria-expanded": String(context.showTasks) }
    });
    tasks.onclick = () => { context.showTasks = !context.showTasks; context.render(); void context.plugin.persist(); };
  }
  const add = views.createEl("button", { text: "+ Add task", attr: { "aria-label": "Add task" } });
  add.onclick = () => context.plugin.openTaskFromList(context.date);
  if (context.mode !== "week") navButton(views, "file-text", "Open selected Daily Note", () => void context.plugin.openDailyNote(context.date));
  if (context.mode !== "month") {
    const layout = views.createEl("select", { attr: { "aria-label": "Schedule layout" } });
    const options = context.mode === "day" ? ["circle", "vertical"] : context.plugin.data.enableWeekHorizontal ? ["vertical", "horizontal", "list"] : ["vertical", "list"];
    for (const value of options) layout.createEl("option", { value, text: value === "circle" ? "Clock" : value === "list" ? "Tasks list" : value[0].toUpperCase() + value.slice(1) });
    layout.value = context.mode === "day" ? context.plugin.data.dayLayout : context.plugin.data.weekLayout === "horizontal" && !context.plugin.data.enableWeekHorizontal ? "vertical" : context.plugin.data.weekLayout;
    layout.onchange = () => {
      if (context.mode === "day") context.plugin.data.dayLayout = layout.value as "circle" | "vertical";
      else context.plugin.data.weekLayout = layout.value as "horizontal" | "vertical" | "list";
      context.weekScroll = null; context.centerTimeline = true;
      void context.plugin.persist();
    };
  }
  const zoomTools = toolbar.createDiv({ cls: "tasktime-nav tasktime-zoom-controls", attr: { "aria-label": "Schedule zoom" } });
  if (context.mode === "month" || (context.mode === "week" && context.plugin.data.weekLayout === "list")) zoomTools.classList.toggle("tasktime-display-none", true);
  const less = zoomTools.createEl("button", { text: "−", attr: { "aria-label": "Zoom out" } });
  less.disabled = context.zoom <= 0.5; less.onclick = () => context.setZoom(context.zoom / 1.25);
  const reset = zoomTools.createEl("button", { text: `${Math.round(context.zoom * 100)}%`, attr: { "aria-label": "Reset zoom to 100%", title: "Reset zoom · pinch or Ctrl/Command + scroll to zoom" } });
  reset.onclick = () => context.setZoom(1);
  const moreZoom = zoomTools.createEl("button", { text: "+", attr: { "aria-label": "Zoom in" } });
  moreZoom.disabled = context.zoom >= 4; moreZoom.onclick = () => context.setZoom(context.zoom * 1.25);
  const dates = toolbar.createDiv({ cls: "tasktime-nav tasktime-date-nav" });
  const step = context.mode === "week" ? 7 : 1;
  navButton(dates, "chevron-left", `Previous ${context.mode}`, () => context.selectDate(context.mode === "month" ? shiftMonth(context.date, -1) : addDays(context.date, -step)));
  const today = dates.createEl("button", { text: context.mode === "month" ? "This month" : context.mode === "week" ? "This week" : "Today", cls: "tasktime-today" });
  today.onclick = () => context.selectDate(dateKey(new Date()));
  today.title = isToday ? "Return to the current time" : "Return to today";
  navButton(dates, "chevron-right", `Next ${context.mode}`, () => context.selectDate(context.mode === "month" ? shiftMonth(context.date, 1) : addDays(context.date, step)));
  const picker = dates.createEl("input", { cls: "tasktime-date-picker", attr: { type: "date", "aria-label": "Jump to date" } });
  picker.value = context.date;
  picker.onchange = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(picker.value) && dateKey(parseKey(picker.value)) === picker.value) context.selectDate(picker.value);
  };
}
