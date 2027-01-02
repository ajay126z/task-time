import { hasSchedule, renderVisibilityControls } from "./visibility";
import { iconButton, mobileMenuTrigger, oncePerOpening, plannerTooltip, showPlannerMenu } from "./icon-button";
import { DAY_DEFAULT_ZOOM, MIN_ZOOM, MAX_ZOOM } from "../calendar/zoom";
import { mobileUI } from "../mobile";
import { type Menu, setIcon } from "obsidian";
import { weekStart } from "../../domain/weekly";
import { renderPeriodNav } from "./period-nav";
import type { PlannerContext } from "./context";
type ToolbarContext = Pick<PlannerContext, "insights" | "inSidebar" | "contentEl" | "minimalBlocks" | "screen" | "displayedDays" | "mode" | "captureSpan" | "centerTimeline" | "syncVisible" | "render" | "hideAllDay" | "plugin" | "showTasks" | "date" | "weekScroll" | "focusNow" | "zoom" | "setZoom" | "selectDate">;

const layouts = {
  calendar: { name: "Calendar", icon: "calendar" },
  grid: { name: "Grid", icon: "layout-grid" },
  minimal: { name: "Minimal Blocks", icon: "minimize-2" },
  blocks: { name: "Blocks", icon: "layout-grid" },
  circle: { name: "Clock", icon: "clock" },
  vertical: { name: "Vertical", icon: "columns-3" },
  horizontal: { name: "Horizontal", icon: "rows-3" },
  list: { name: "Tasks list", icon: "list" },
};

export function renderPlannerToolbar(context: ToolbarContext, root: HTMLElement, isToday: boolean, useHeader = false) {
  const screen = context.screen;
  const exitScreen = (parent: HTMLElement) => {
    if (screen?.active) iconButton(parent, "minimize-2", "Exit full screen", () => screen.toggle(), false)
      .addClass("tasktime-exit-screen");
  };
  if (context.minimalBlocks) {
    const bar = root.createDiv({ cls: "tasktime-minimal-nav" });
    exitScreen(bar);
    const fitDate = renderPeriodNav(context, bar, context.date, isToday, true);
    const exit = iconButton(bar, "maximize-2", "Exit Minimal Blocks", () => {
      context.minimalBlocks = false;
      context.render();
    });
    exit.setAttribute("data-tt-nav", "layout");
    fitDate();
    return;
  }
  const toolbar = root.createDiv({ cls: "tasktime-toolbar" });
  if (!mobileUI(root.ownerDocument) && context.plugin.data.desktopViewOptions !== "buttons") toolbar.addClass("tasktime-adaptive");
  const days = context.mode === "week" ? context.displayedDays : [context.date];
  const selectedDate = days.includes(context.date) ? context.date : days[0];
  const views = toolbar.createDiv({ cls: "tasktime-nav tasktime-views", attr: { role: "group", "aria-label": "View and layout" } });
  renderViewSwitch(context, views);
  const mobile = mobileUI(root.ownerDocument);
  if (!useHeader && !context.insights?.open) renderLayout(context, views, mobile);

  const hasTimeline = hasSchedule(context);
  if (!useHeader) {
    const actions = toolbar.createDiv({ cls: "tasktime-nav tasktime-actions", attr: { role: "group", "aria-label": "View options and tasks" } });
    if (!mobile && context.plugin.canUndoSchedule) iconButton(actions, "undo-2", "Undo last schedule change", () => void context.plugin.undoSchedule());
    renderVisibilityControls(actions, context, mobile);
    exitScreen(actions);
    if (!mobile) {
      if (context.mode !== "week") {
        iconButton(actions, "file-text", "Open selected Daily Note", () => void context.plugin.openDailyNote(context.date));
      } else if (context.plugin.data.weeklyTasksEnabled) {
        iconButton(actions, "file-text", "Open weekly note", () => void context.plugin.openWeeklyNote(weekStart(days[0], context.plugin.data.weekStartsOn)));
      } else actions.addClass("tasktime-no-note");
      iconButton(actions, "plus", "Add task", () => context.plugin.openTaskFromList(context.mode === "week" ? selectedDate : context.date)).addClass("tasktime-add");
    }
  }

  const tools = toolbar.createDiv({ cls: "tasktime-nav tasktime-tools-row", attr: { role: "group", "aria-label": context.mode === "cycle" ? "Date and period" : "Date and zoom" } });
  const fitDate = renderPeriodNav(context, tools, selectedDate, isToday);
  if (hasTimeline) renderZoom(context, tools);
  if (context.mode === "day" && !context.minimalBlocks) {
    tools.addClass("tasktime-day-tools");
    const button = iconButton(tools, "list-checks", context.showTasks ? "Hide task panel" : "Show task panel", () => {
      context.showTasks = !context.showTasks;
      context.render();
      void context.plugin.persist();
      context.contentEl.querySelector<HTMLElement>(context.showTasks ? ".tasktime-day-close" : ".tasktime-day-tasks")?.focus({ preventScroll: true });
    });
    button.addClass("tasktime-day-tasks");
    button.setAttribute("data-tt-nav", "day-tasks");
    button.setAttribute("aria-expanded", String(context.showTasks));
    button.createSpan({ text: "Tasks" });
  }
  fitDate();
}

function renderZoom(context: ToolbarContext, tools: HTMLElement) {
  const zoomTools = tools.createDiv({ cls: "tasktime-nav tasktime-zoom-controls", attr: { role: "group", "aria-label": "Schedule zoom" } });
  const baseline = context.mode === "day" ? DAY_DEFAULT_ZOOM : 1;
  const less = zoomTools.createEl("button", { text: "−", attr: { "aria-label": "Zoom out" } });
  less.setAttribute("data-tt-nav", "out");
  less.disabled = context.zoom <= MIN_ZOOM; less.onclick = () => context.setZoom(context.zoom / 1.25);
  const reset = zoomTools.createEl("button", { text: `${Math.round(context.zoom / baseline * 100)}%`, attr: { "aria-label": "Reset zoom to 100%", title: "Reset zoom · pinch or Ctrl/Command + scroll to zoom" } });
  reset.setAttribute("data-tt-nav", "reset");
  reset.setAttribute("data-zoomed", String(context.zoom !== baseline));
  const mobile = mobileUI(context.contentEl.ownerDocument);
  if (mobile && context.mode !== "day") {
    reset.onclick = reset.ondblclick = () => context.setZoom(baseline);
  } else {
    reset.setAttribute("aria-label", "Zoom presets");
    reset.setAttribute("title", "Zoom presets · 100% resets zoom");
    reset.setAttribute("aria-haspopup", "menu");
    reset.setAttribute("aria-expanded", "false");
    const populate = (menu: Menu) => {
      for (const percent of [50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 600, 800]) {
        const scale = percent / 100 * baseline;
        if (scale < MIN_ZOOM || scale > MAX_ZOOM) continue;
        menu.addItem(item => item.setTitle(percent === 100 ? "100% (Reset)" : percent + "%")
          .setChecked(Math.abs(context.zoom - scale) < 0.001)
          .onClick(oncePerOpening(() => context.setZoom(scale))));
      }
    };
    reset.onclick = mobile ? mobileMenuTrigger(reset, context.contentEl, populate) : () => showPlannerMenu(reset, populate);
  }
  const moreZoom = zoomTools.createEl("button", { text: "+", attr: { "aria-label": "Zoom in" } });
  moreZoom.setAttribute("data-tt-nav", "in");
  moreZoom.disabled = context.zoom >= MAX_ZOOM; moreZoom.onclick = () => context.setZoom(context.zoom * 1.25);
}

function renderViewSwitch(context: ToolbarContext, views: HTMLElement) {
  const tabs = views.createDiv({ cls: "tasktime-mode-switch", attr: { "aria-label": "Planner view", role: "group" } });
  const modes: ToolbarContext["mode"][] = ["day", "week"];
  if (context.plugin.data.cycleEnabled) modes.push("cycle");
  for (const mode of modes) {
    const button = tabs.createEl("button", { text: mode === "day" ? "Day" : mode === "week" ? "Week" : "Cycle", attr: { "aria-pressed": String(context.mode === mode) } });
    button.setAttribute("data-tt-nav", mode);
    button.onkeydown = event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = modes.indexOf(mode);
      const next = event.key === "ArrowRight" ? (index + 1) % modes.length
        : event.key === "ArrowLeft" ? (index + modes.length - 1) % modes.length
        : event.key === "Home" ? 0 : event.key === "End" ? modes.length - 1 : -1;
      if (next < 0) return;
      event.preventDefault();
      event.stopPropagation();
      const target = tabs.children[next] as HTMLButtonElement;
      target.focus({ preventScroll: true });
      target.click();
    };
    button.onclick = () => switchView(context, mode);
  }
}

function switchView(context: ToolbarContext, mode: ToolbarContext["mode"]) {
  if (context.mode === mode) return;
  context.mode = mode;
  context.captureSpan = undefined;
  context.centerTimeline = true;
  context.syncVisible();
  context.render();
}

function renderLayout(context: ToolbarContext, views: HTMLElement, mobile: boolean) {
  views.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  const picker = mobile
    ? views.createEl("button", { cls: "tasktime-layout-picker", attr: { type: "button", "data-tt-nav": "layout", "aria-haspopup": "menu", "aria-expanded": "false" } })
    : views.createDiv({ cls: "tasktime-layout-picker" });
  const symbol = picker.createSpan({ cls: "tasktime-layout-icon", attr: { "aria-hidden": "true" } });
  const label = picker.createSpan({ cls: "tasktime-layout-name", attr: { "aria-hidden": "true" } });
  setIcon(picker.createSpan({ cls: "tasktime-layout-chevron", attr: { "aria-hidden": "true" } }), "chevron-down");
  const display = (key: keyof typeof layouts) => {
    setIcon(symbol, layouts[key].icon);
    label.textContent = layouts[key].name;
    const title = "Schedule layout · " + layouts[key].name;
    if (mobile) picker.setAttribute("aria-label", title);
    else plannerTooltip(picker, title);
  };
  const { selected, options, choose, populate } = layoutChoices(context, display);
  display(selected);
  if (mobile) {
    picker.onclick = mobileMenuTrigger(picker, context.contentEl, populate);
    return;
  }
  const layout = picker.createEl("select", { attr: { "aria-label": "Schedule layout", "data-tt-nav": "layout" } });
  for (const value of options) layout.createEl("option", { value, text: layouts[value].name });
  layout.value = selected;
  layout.onchange = () => choose(layout.value as keyof typeof layouts);
}

export function headerLayout(context: ToolbarContext) {
  if (context.insights?.open) return { icon: "x", name: "Close time insights" };
  return layouts[layoutChoices(context).selected];
}

export function populateHeaderLayouts(menu: Menu, context: ToolbarContext) {
  const insights = context.insights;
  if (insights?.open) {
    menu.addItem(item => item.setTitle("Close time insights").setIcon("x").onClick(oncePerOpening(() => insights.toggle())));
    return;
  }
  layoutChoices(context).populate(menu);
}

function layoutChoices(context: ToolbarContext, display?: (key: keyof typeof layouts) => void) {
  const data = context.plugin.data;
  const day = context.mode === "day";
  const cycle = context.mode === "cycle";
  const options: (keyof typeof layouts)[] = cycle ? ["calendar", "grid"] : day ? ["circle", "vertical", "blocks"]
    : data.enableWeekHorizontal ? ["vertical", "horizontal", "blocks", "list"] : ["vertical", "blocks", "list"];
  if (!cycle && data.enableMinimalBlocks) options.push("minimal");
  let selected: keyof typeof layouts = cycle ? data.cycleLayout : context.minimalBlocks ? "minimal" : day ? data.dayLayout
    : data.weekLayout === "horizontal" && !data.enableWeekHorizontal ? "vertical" : data.weekLayout;
  const choose = (key: keyof typeof layouts) => {
    if (key === selected || !options.includes(key)) return;
    if (key === "calendar" || key === "grid") {
      data.cycleLayout = key;
      selected = key;
      display?.(key);
      void context.plugin.persist();
      return;
    }
    if (key === "minimal") {
      context.minimalBlocks = true;
      context.render();
      return;
    }
    if (context.minimalBlocks) {
      context.minimalBlocks = false;
      if (key === (day ? data.dayLayout : data.weekLayout)) {
        context.render();
        return;
      }
    }
    if (day) {
      if (key === "horizontal" || key === "list" || key === data.dayLayout) return;
      data.dayLayout = key;
    } else {
      if (key === "circle" || key === data.weekLayout) return;
      data.weekLayout = key;
    }
    selected = key;
    display?.(key);
    context.weekScroll = null; context.centerTimeline = true;
    void context.plugin.persist();
  };
  function populate(menu: Menu) {
    for (const key of options) {
      menu.addItem(item => item.setTitle(layouts[key].name).setIcon(layouts[key].icon)
        .setChecked(key === selected).onClick(oncePerOpening(() => choose(key))));
    }
  }
  return { selected, options, choose, populate };
}
