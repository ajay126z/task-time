import { remapFilter } from "../domain/category-organizer";
import { categoryMatches } from "../domain/category-groups";
import { TimeInsights } from "./planner/time-insights";
import { clearTouchSelection } from "./calendar/touch-selection";
import { mobileMenuTrigger, oncePerOpening, plannerTooltip } from "./planner/icon-button";
import { activityLegend, type TrackActivity } from "./calendar/activity-legend";
import { enabledActivityColors, legendKey } from "./activity-tint";
import { mobileScreen } from "./planner/mobile-navigation";
import { mobileUI } from "./mobile";
import { displayedWeekDays, weekStep } from "./planner/week-display";
import { drawBlockSummary, drawDaySlices } from "./planner/block-summary";
import { cancelTaskDrags } from "./calendar/drag-lifecycle";
import { activeDayHours, visibleHours } from "../domain/hours";
import { effectivePriorityTags } from "../domain/priority";
import { clockCornerSpace, fittedVerticalScale, horizontalZoom, weekFixedWidth } from "./calendar/fit";
import { PlannerCalendarBindings } from "./planner/calendar-bindings";
import type { PlannerContext } from "./planner/context";
import { panelSide, resizeSidePanel } from "./planner/desktop-panel";
import { resizePlannerPanes } from "./planner/pane-resize";
import { PlannerTaskLists } from "./planner/task-lists";
import { updatePeriodNav } from "./planner/period-nav";
import { movePeriod } from "./planner/period-nav";
import { paneMenuVersion, populateViewOptions } from "./planner/visibility";
import { headerLayout, populateHeaderLayouts, renderPlannerToolbar } from "./planner/toolbar";

import { ItemView, type Menu, setIcon, WorkspaceLeaf } from "obsidian";
import type { Activity, ActivityColor } from "../core/types";
import { dateKey, formatClock } from "../domain/plan";
import type TaskTimePlugin from "../main";
import { cancelAllDayDrag } from "./calendar/all-day-drag";
import { cyclePeriod } from "../domain/cycle";
import { drawCycleAgenda } from "./planner/cycle-agenda";
import { clearCycleSelection, drawCyclePanel } from "./planner/cycle-panel";
import { drawCycle, drawCycleTabs, type CycleDisplay } from "./planner/cycle";
import { timelineScrollFor } from "./calendar/timeline-position";
import { WEEK_HOUR_PX } from "./calendar/week";
import type { ZoomPoint } from "./calendar/zoom";
import { bindPlannerZoom, clampZoom, loadZoom, saveZoom, zoomScroll } from "./calendar/zoom";

import { weekDays, weeklyKey, weekStart } from "../domain/weekly";

export const VIEW_TYPE = "tasktime-view";
export type PlannerTarget = "day-blocks" | "week-blocks" | "day-clock" | "day-timeline" | "day-vertical" | "week-vertical" | "week-horizontal" | "week-list" | "month" | "cycle" | "cycle-month" | "today" | "previous" | "next";

export class TaskTimeView extends ItemView {
  private screen?: ReturnType<typeof mobileScreen>;
  private mobileLayoutAction?: HTMLElement;
  private headerInUse = false;
  private disposed = false;
  private readonly mobileZoom: boolean;
  private dayZoom: number;
  private weekZoom: number;
  private get zoom() { return this.mode === "day" ? this.dayZoom : this.weekZoom; }
  private set zoom(value: number) {
    if (this.mode === "day") this.dayZoom = value;
    else if (this.mode === "week") this.weekZoom = value;
  }
  private weeklyTasksCollapsed = false;
  private focusNow = false;
  private showCircleTimeline = true;
  private expandedAllDay?: string;
  private collapsedListDays = new Set<string>();
  private collapsedSchedules = new Set<string>();
  private expandedEmptyDays = new Set<string>();
  private tightTimeline = false;
  private collapsedAllDay = new Set<string>();
  private get hideAllDay() {
    if (this.mode === "day") return this.plugin.data.hideDayAllDay;
    return this.mode === "week" && this.plugin.data.hideWeekAllDay;
  }
  private set hideAllDay(value: boolean) {
    if (this.mode === "day") this.plugin.data.hideDayAllDay = value;
    else if (this.mode === "week") this.plugin.data.hideWeekAllDay = value;
  }
  private collapsedChecklists = new Set<string>();
  private childDisclosure(day: string, id: string) {
    const key = `${day}:${id}`;
    return { collapsed: this.collapsedChecklists.has(key), onChange: (collapsed: boolean) => {
      if (collapsed) this.collapsedChecklists.add(key); else this.collapsedChecklists.delete(key);
    } };
  }
  private get priorityTags() { return effectivePriorityTags(this.plugin.data); }
  private groupedWeekTasks = false;
  private minimalWeekTasks = false;
  private get showTasks() {
    if (this.mode === "day") return this.plugin.data.showDayTasks;
    return this.minimalBlocks ? this.minimalWeekTasks : this.plugin.data.showWeekTasks;
  }
  private set showTasks(value: boolean) {
    if (this.mode === "day") this.plugin.data.showDayTasks = value;
    else if (this.minimalBlocks) this.minimalWeekTasks = value;
    else this.plugin.data.showWeekTasks = value;
  }
  private slicesOpen = false;
  private readonly blockDetails = { day: false, week: false };
  private dialScroll = { left: 0, top: 0 };
  private date = dateKey(new Date());
  private weekPageStart?: string;
  private get displayedDays() {
    if (this.mode === "cycle") {
      const period = cyclePeriod(this.date, this.plugin.data);
      return weekDays(this.date, this.plugin.data.weekStartsOn).filter(day => day >= period.start && day <= period.end);
    }
    return displayedWeekDays(this.date, this.plugin.data, this.weekPageStart);
  }
  private mode: PlannerContext["mode"] = "day";
  private readonly insights = new TimeInsights();
  private cycleDisplay: CycleDisplay = { metric: "workload", expanded: false };
  private cycleOffsets = { overview: 0, tasks: 0, insights: 0, agenda: 0 };
  private loadedCycle = "";
  private half: 0 | 1 | null = null; // null = follow the current time (today) or AM (other days)
  private lastMinute = -1;
  private renderedToday = "";
  private renderedDate = "";
  private renderedLayout = "";
  private minimalBlocks = false;
  private clockRatio = 60;
  private weekRatio = 60;
  private cycleRatio = 70;
  private mobileCycleRatio = 60;
  private busy = false; // true while a timeline or dial drag is in progress
  private dirty = false;
  private tlScroll: number | null = null;
  private dayTimelineObserver?: ResizeObserver;
  private centerTimeline = true;
  private readonly brush = { open: false, name: "", event: false };
  private readonly blockHighlight: import("./calendar/activity-legend").ActivityHighlight = {
    changed: () => this.filterTaskRows(),
  };

  private filterTaskRows() {
    if (this.mode === "cycle" || this.minimalBlocks) return;
    for (const row of Array.from(this.contentEl.querySelectorAll<HTMLElement>(".tasktime-item, .tasktime-weekly-note-task, .tasktime-all-day-task"))) {
      row.classList.toggle("is-category-hidden", !categoryMatches(this.blockHighlight.tag, row.getAttribute("data-tt-category") ?? undefined));
    }
  }
  private clockActivities?: TrackActivity;
  private weekScroll: number | null = null;
  private horizontalWeekScroll: number | null = null;
  private horizontalWeekTop = 0;
  private captureSpan: { start: number; duration: number } | undefined;

  constructor(leaf: WorkspaceLeaf, private plugin: TaskTimePlugin) {
    super(leaf);
    this.mobileZoom = mobileUI(this.contentEl?.ownerDocument);
    this.dayZoom = loadZoom(plugin.app, "day", this.mobileZoom);
    this.weekZoom = loadZoom(plugin.app, "week", this.mobileZoom);
  }

  private get renderContext(): PlannerContext {
    // Live getters must retain the view as their receiver rather than the adapter object.
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- Accessor receivers are the adapter, so retain the view in the closure.
    const view = this;
    return {
      screen: view.screen,
      insights: {
        get open() { return view.insights.open; },
        toggle() {
          if (view.insights.open) {
            view.insights.close(true);
            view.syncVisible();
          } else if (view.mode === "cycle" && view.plugin.data.cycleEnabled && view.plugin.data.timeInsightsEnabled) {
            view.insights.open = true;
            view.brush.open = false;
          }
          view.render();
        },
      },
      get inSidebar() { return view.inSidebar; },
      get minimalBlocks() { return view.minimalBlocks; }, set minimalBlocks(value) { view.minimalBlocks = value; },
      get plugin() { return view.plugin; },
      get displayedDays() { return view.displayedDays; },
      get priorityTags() { return view.priorityTags; },
      get mode() { return view.mode; }, set mode(value) { view.mode = value; },
      get date() { return view.date; }, set date(value) { view.date = value; },
      get zoom() { return view.zoom; }, set zoom(value) { view.zoom = value; },
      get groupedWeekTasks() { return view.groupedWeekTasks; },
      openWeekTasks: day => view.openWeekTasks(day),
      closeWeekTasks: day => view.closeWeekTasks(day),
      get showTasks() { return view.showTasks; }, set showTasks(value) { view.showTasks = value; },
      get hideAllDay() { return view.hideAllDay; }, set hideAllDay(value) { view.hideAllDay = value; },
      get weeklyTasksCollapsed() { return view.weeklyTasksCollapsed; }, set weeklyTasksCollapsed(value) { view.weeklyTasksCollapsed = value; },
      get expandedAllDay() { return view.expandedAllDay; }, set expandedAllDay(value) { view.expandedAllDay = value; },
      get collapsedListDays() { return view.collapsedListDays; },
      get collapsedSchedules() { return view.collapsedSchedules; },
      get expandedEmptyDays() { return view.expandedEmptyDays; },
      get collapsedAllDay() { return view.collapsedAllDay; },
      get busy() { return view.busy; }, set busy(value) { view.busy = value; },
      get dirty() { return view.dirty; }, set dirty(value) { view.dirty = value; },
      get captureSpan() { return view.captureSpan; }, set captureSpan(value) { view.captureSpan = value; },
      get centerTimeline() { return view.centerTimeline; }, set centerTimeline(value) { view.centerTimeline = value; },
      brush: view.brush,
      blockHighlight: view.blockHighlight,
      clockActivities: view.clockActivities,
      get weekScroll() { return view.weekScroll; }, set weekScroll(value) { view.weekScroll = value; },
      get horizontalWeekScroll() { return view.horizontalWeekScroll; }, set horizontalWeekScroll(value) { view.horizontalWeekScroll = value; },
      get horizontalWeekTop() { return view.horizontalWeekTop; }, set horizontalWeekTop(value) { view.horizontalWeekTop = value; },
      get tlScroll() { return view.tlScroll; }, set tlScroll(value) { view.tlScroll = value; },
      get dayTimelineObserver() { return view.dayTimelineObserver; }, set dayTimelineObserver(value) { view.dayTimelineObserver = value; },
      get focusNow() { return view.focusNow; }, set focusNow(value) { view.focusNow = value; },
      get half() { return view.half; }, set half(value) { view.half = value; },
      get dialScroll() { return view.dialScroll; }, set dialScroll(value) { view.dialScroll = value; },
      get contentEl() { return view.contentEl; },
      get clockRatio() { return view.clockRatio; }, set clockRatio(value) { view.clockRatio = value; },
      get weekRatio() { return view.weekRatio; }, set weekRatio(value) { view.weekRatio = value; },
      get cycleRatio() { return mobileUI(view.contentEl.ownerDocument) ? view.mobileCycleRatio : view.cycleRatio; },
      set cycleRatio(value) {
        if (mobileUI(view.contentEl.ownerDocument)) view.mobileCycleRatio = value;
        else view.cycleRatio = value;
      },
      render: (...args) => view.render(...args),
      syncVisible: (...args) => view.syncVisible(...args),
      selectDate: (...args) => view.selectDate(...args),
      setZoom: (...args) => view.setZoom(...args),
      positionTimeline: (...args) => view.positionTimeline(...args),
      previewCapture: (...args) => view.previewCapture(...args),
      focusCapture: (...args) => view.focusCapture(...args),
      drawAllDay: (...args) => view.drawAllDay(...args),
      childDisclosure: (...args) => view.childDisclosure(...args),
    };
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return "TaskTime"; }
  getIcon() { return "clock"; }

  private get inSidebar() {
    if (this.contentEl.ownerDocument.body?.classList.contains("is-sidebar-web-view")) return true;
    const root = this.leaf?.getRoot();
    return !!root && (root === this.app.workspace.leftSplit || root === this.app.workspace.rightSplit);
  }

  private hasMobileHeader() {
    const action = this.mobileLayoutAction;
    if (!action || this.screen?.active || this.leaf.getRoot() !== this.app.workspace.rootSplit) return false;
    const body = this.contentEl.ownerDocument.body;
    if (body.classList.contains("is-sidebar-web-view")) return false;
    // Native header actions can be visible outside the web view with zero DOM size.
    return body.classList.contains("has-native-chrome") || action.getClientRects().length > 0;
  }

  override onPaneMenu(menu: Menu, source: string) {
    super.onPaneMenu(menu, source);
    if (source !== "more-options" || !this.hasMobileHeader()) return;
    menu.addSeparator();
    if (this.minimalBlocks) {
      menu.addItem(item => item.setTitle("Exit Minimal Blocks").setIcon("maximize-2").onClick(oncePerOpening(() => {
        this.minimalBlocks = false;
        this.render();
      })));
    }
    populateViewOptions(menu, this.renderContext, true);
  }

  async onOpen() {
    this.disposed = false;
    this.contentEl.addClass("tasktime-view");
    if (mobileUI(this.contentEl.ownerDocument)) {
      const inMain = () => !this.screen?.active && this.leaf.getRoot() === this.app.workspace.rootSplit;
      const updateHeader = () => {
        this.contentEl.toggleClass("tasktime-mobile-main", inMain());
        if (!this.disposed && this.headerInUse !== this.hasMobileHeader()) this.render();
      };
      this.screen = mobileScreen(this.app, this.contentEl, () => {
        this.contentEl.toggleClass("tasktime-mobile-main", inMain());
        if (!this.disposed) this.render();
      });
      this.register(() => this.screen?.close());
      const action = this.addAction(headerLayout(this.renderContext).icon, "Schedule layout", event => openLayout(event));
      const openLayout = mobileMenuTrigger(action, this.contentEl, menu => populateHeaderLayouts(menu, this.renderContext));
      this.mobileLayoutAction = action;
      this.registerEvent(this.app.workspace.on("layout-change", updateHeader));
      this.contentEl.toggleClass("tasktime-mobile-main", inMain());
      const headerObserver = new ResizeObserver(updateHeader);
      headerObserver.observe(action);
      this.register(() => headerObserver.disconnect());
    } else {
      let action: HTMLElement | undefined;
      const updateMainPaneAction = () => {
        const visible = this.inSidebar;
        if (visible && !action) {
          action = this.addAction("panel-top", "Open TaskTime in main pane", () => void this.plugin.openInMainPane());
        }
        action?.toggle(visible);
      };
      updateMainPaneAction();
      this.registerEvent(this.app.workspace.on("layout-change", updateMainPaneAction));
    }
    this.register(() => { this.disposed = true; this.insights.close(); cancelTaskDrags(this.contentEl); cancelAllDayDrag(this.contentEl); });
    this.register(() => this.dayTimelineObserver?.disconnect());
    this.registerDomEvent(this.contentEl, "keydown", event => {
      if (this.brush.open && event.key === "Escape" && !event.defaultPrevented && !this.busy) {
        event.preventDefault();
        this.brush.open = false;
        this.render();
      }
    });
    this.register(bindPlannerZoom(this.contentEl, () => this.zoom, (zoom, point) => this.setZoom(zoom, point)));
    this.render();
    this.syncVisible();
    this.registerEvent(this.app.workspace.on("active-leaf-change", (leaf) => {
      if (leaf === this.leaf) { this.centerTimeline = true; this.positionTimeline(); }
    }));
    let previousWidth = this.contentEl.clientWidth;
    let previousHeight = this.contentEl.clientHeight;
    const observer = new ResizeObserver(() => {
      const width = this.contentEl.clientWidth;
      if (width > 0 && previousWidth === 0) this.centerTimeline = true;
      const height = this.contentEl.clientHeight;
      const changed = width !== previousWidth || height !== previousHeight;
      previousWidth = width; previousHeight = height;
      if (changed) this.render();
      this.positionTimeline();
    });
    observer.observe(this.contentEl);
    this.register(() => observer.disconnect());
    this.registerInterval(window.setInterval(() => {
      const n = new Date();
      const minute = n.getHours() * 60 + n.getMinutes();
      const today = dateKey(n);
      if (today !== this.renderedToday) this.render();
      else if (minute !== this.lastMinute) {
        this.lastMinute = minute;
        if (this.visibleDates().includes(today)) this.render();
      }
    }, 5000));
  }

  refresh(changed?: ReadonlySet<string>) {
    if (this.disposed) return;
    if (changed) {
      const visible = this.visibleDates();
      if (this.mode === "cycle") visible.push(weeklyKey(weekStart(this.date, this.plugin.data.weekStartsOn)));
      if (this.mode === "week") visible.push(weeklyKey(weekStart(this.displayedDays[0], this.plugin.data.weekStartsOn)));
      if (!this.insights.includes(changed) && !visible.some(day => changed.has(day))) return;
    }
    this.render();
  }


  private render() {
    if (this.disposed) return;
    if (this.busy) { this.dirty = true; return; }
    this.dirty = false;
    const quiet = this.plugin.data.showPlannerTooltips === false;
    this.contentEl.classList.toggle("tasktime-no-tooltips", quiet);
    // Nested shelves have independent scrolling even when the calendar itself is stationary.
    const shelves = ".tasktime-weekly-note-body, .tasktime-week-all-day, .tasktime-week-all-day-cell";
    const samePeriod = this.renderedDate === this.date;
    const offsets = samePeriod ? Array.from(this.contentEl.querySelectorAll(shelves), el => el.scrollTop) : [];
    const top = this.contentEl.scrollTop;
    this.renderPlanner();
    this.filterTaskRows();
    if (samePeriod) {
      this.contentEl.scrollTop = top;
      if (offsets.some(Boolean)) this.contentEl.querySelectorAll(shelves).forEach((el, i) => { el.scrollTop = offsets[i] ?? 0; });
    }
    if (quiet) this.suppressHints();
  }

  private suppressHints() {
    // Keep descriptive text accessible without triggering browser hover popups.
    for (const el of Array.from(this.contentEl.querySelectorAll("[title]"))) {
      const hint = el.getAttribute("title");
      if (hint && !el.hasAttribute("aria-description") && hint !== el.getAttribute("aria-label")) {
        el.setAttribute("aria-description", hint);
      }
      el.removeAttribute("title");
    }
  }

  private previousCategories?: ActivityColor[];
  private renderPlanner() {
    const before = this.previousCategories, after = enabledActivityColors(this.plugin.data) ?? this.plugin.data.activityColors;
    if (before && before !== after) {
      this.blockHighlight.tag = remapFilter(this.blockHighlight.tag, before, after);
      this.cycleDisplay.category = remapFilter(this.cycleDisplay.category, before, after);
      this.insights.remapCategories(key => remapFilter(key, before, after));
    }
    this.previousCategories = after;
    const cycleDisabled = this.mode === "cycle" && !this.plugin.data.cycleEnabled;
    if (cycleDisabled) this.mode = "week";
    if (cycleDisabled || (this.insights.open && (this.mode !== "cycle" || !this.plugin.data.timeInsightsEnabled))) {
      this.insights.close();
      this.syncVisible();
    }
    if (this.mode !== "cycle") this.loadedCycle = "";
    if (this.mode !== "cycle") {
      this.cycleDisplay.lastClick = undefined;
      this.cycleDisplay.selection = undefined;
      this.cycleDisplay.weekClick = undefined;
    }
    if (!this.plugin.data.enableMinimalBlocks) this.minimalBlocks = false;
    if (!this.minimalBlocks || this.mode !== "week") this.minimalWeekTasks = false;
    if (this.mode !== "week" || !this.showTasks || (!this.minimalBlocks && this.plugin.data.weekLayout === "list")) {
      this.groupedWeekTasks = false;
    }
    this.dayTimelineObserver?.disconnect();
    this.dayTimelineObserver = undefined;
    const root = this.contentEl;
    // Read the outgoing panel before rebuilding it. A tab switch has already changed the preference.
    const offsets = this.cycleOffsets;
    if (this.mode !== "cycle" || this.renderedDate !== this.date || this.cycleDisplay.resetPanel) {
      offsets.overview = offsets.tasks = offsets.insights = offsets.agenda = 0;
    } else {
      const previous = root.querySelector(".tasktime-cycle-panel");
      if (previous) offsets[previous.getAttribute("data-panel") === "tasks" ? "tasks" : "overview"] = previous.scrollTop;
      const insight = root.querySelector(".tasktime-insights");
      // The loading placeholder cannot hold the report's scroll position.
      if (insight?.querySelector(".tasktime-insight-cards")) offsets.insights = insight.scrollTop;
      if (this.insights.open && !insight) this.cycleDisplay.scroll = root.querySelector(".tasktime-clock-pane")?.scrollTop;
    }
    const oldScroll = root.querySelector(".tasktime-week-horizontal") ?? root.querySelector(".tasktime-tl-scroll");
    if (oldScroll && !this.centerTimeline) this.tlScroll = oldScroll.scrollLeft;
    if (this.mode === "week" && oldScroll && (!mobileUI(root.ownerDocument) || oldScroll.classList.contains("tasktime-week-horizontal"))) { this.horizontalWeekScroll = oldScroll.scrollLeft; this.horizontalWeekTop = oldScroll.scrollTop; }
    const legendScroll = this.mode === "cycle" ? root.querySelector(".tasktime-week-legend")?.scrollLeft : undefined;
    const oldWeek = root.querySelector(".tasktime-week-body");
    const layout = this.minimalBlocks ? "blocks" : this.mode === "day" ? this.plugin.data.dayLayout : this.plugin.data.weekLayout;
    const layoutKey = this.mode + "/" + (this.mode === "cycle" ? this.plugin.data.cycleLayout : this.minimalBlocks ? "minimal" : layout);
    if (this.mode === "cycle" && this.renderedLayout !== layoutKey) this.cycleDisplay.reveal = true;
    if (this.renderedLayout !== layoutKey) this.brush.open = false;
    this.renderedLayout = layoutKey;
    if (oldWeek && !this.focusNow) {
      const sameGrid = oldWeek.classList.contains("tasktime-block-grid") === (layout === "blocks")
        && oldWeek.getAttribute("data-period") === this.mode;
      this.weekScroll = sameGrid ? oldWeek.scrollTop : null;
    }
    const oldAgenda = this.mode === "cycle" && this.plugin.data.continuousCycleAgenda && !this.cycleDisplay.resetPanel
      ? root.querySelector<HTMLElement>(".tasktime-cycle-agenda-day.is-agenda-focus") : null;
    const agendaPanel = oldAgenda?.parentElement;
    if (oldAgenda && agendaPanel) offsets.agenda = Math.max(0, agendaPanel.getBoundingClientRect().top
      + agendaPanel.clientTop - oldAgenda.getBoundingClientRect().top);
    const listScroll = this.renderedDate === this.date ? root.querySelector(".tasktime-task-pane")?.scrollTop ?? 0 : 0;
    const upperScroll = this.renderedDate === this.date ? root.querySelector(".tasktime-clock-pane")?.scrollTop ?? 0 : 0;
    this.renderedDate = this.date;
    const oldDial = root.querySelector(".tasktime-dial-viewport");
    if (oldDial) this.dialScroll = { left: oldDial.scrollLeft, top: oldDial.scrollTop };
    this.clockActivities = undefined;
    // Sync and minute ticks rebuild the toolbar. Keep keyboard navigation in this pane.
    const active = root.ownerDocument.activeElement;
    // Focusing a replacement native picker during dismissal can reopen it on mobile.
    const mobilePicker = active && mobileUI(root.ownerDocument) &&
      (active.tagName === "SELECT" || active.tagName === "INPUT");
    const navFocus = active && !mobilePicker && root.contains(active) ? active.getAttribute("data-tt-nav") : null;
    const focusedDate = this.mode === "cycle" && active && root.contains(active) ? active.getAttribute("data-cycle-date") : null;
    clearTouchSelection(root);
    // Keep focused Cycle controls (including an open native picker) connected during sync.
    const retained = this.mode === "cycle" && !this.insights.open
      ? root.querySelector<HTMLElement>(".tasktime-cycle-controls") : null;
    if (retained) {
      for (const child of Array.from(root.children)) if (child !== retained) root.removeChild(child);
    } else root.empty();
    root.style.setProperty("--tasktime-grid-light", String(this.plugin.data.gridLightVisibility / 100));
    root.style.setProperty("--tasktime-grid-dark", String(this.plugin.data.gridDarkVisibility / 100));

    root.classList.toggle("tasktime-day-layout", this.mode === "day");
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    this.lastMinute = nowMin;
    const today = dateKey(now);
    this.renderedToday = today;
    if (this.mode !== "week" || weekStep(this.plugin.data) === 7) this.weekPageStart = undefined;
    this.drawNav(root, this.date === today);
    if (retained) {
      const toolbar = root.querySelector(".tasktime-toolbar");
      if (toolbar) root.prepend(toolbar);
    }
    this.plugin.activityTimer?.render(root);
    if (this.insights.open) {
      const tabs = root.createDiv({ cls: "tasktime-cycle-head tasktime-insight-tabs" });
      drawCycleTabs(tabs, this.renderContext, this.cycleDisplay);
      this.insights.draw(root, this.renderContext, today, nowMin);
      const pane = root.querySelector<HTMLElement>(".tasktime-insights");
      if (pane) pane.scrollTop = offsets.insights;
      if (navFocus) root.querySelector<HTMLElement>('[data-tt-nav="' + navFocus + '"]')?.focus({ preventScroll: true });
      return;
    }
    const mode = this.mode;
    if (mode !== "cycle" && !this.minimalBlocks) drawBlockSummary(root, mode, this.date, today, nowMin, this.plugin.data, day => this.plugin.getPlan(day),
      mode === "week" ? this.displayedDays : [this.date], this.blockDetails[mode], open => { this.blockDetails[mode] = open; this.render(); });
    if (navFocus && mode !== "cycle") root.querySelector<HTMLElement>('[data-tt-nav="' + navFocus + '"]')?.focus({ preventScroll: true });
    if (mode === "cycle") {
      const period = cyclePeriod(this.date, this.plugin.data);
      this.syncCycle(period);
      const controls = retained ?? root.createDiv({ cls: "tasktime-cycle-controls" });
      const split = root.createDiv({ cls: "tasktime-split tasktime-cycle" });
      const upper = split.createDiv({ cls: "tasktime-clock-pane" });
      const context = this.renderContext;
      const display = this.cycleDisplay;
      const continuous = this.plugin.data.cyclePanelMode === "tasks" && this.plugin.data.continuousCycleAgenda && !this.plugin.data.hideCyclePanel;
      if (!display.selection && (continuous || (this.plugin.data.cyclePeriod === "month" &&
        this.plugin.data.cyclePanelMode === "tasks" && !this.plugin.data.hideCyclePanel))) display.selection = "day";
      let lower: HTMLElement | undefined;
      if (!this.plugin.data.hideCyclePanel) {
        const divider = split.createDiv({ cls: "tasktime-divider", attr: { role: "separator", tabindex: "0", "aria-label": "Resize cycle and details", "aria-orientation": "horizontal", "aria-valuemin": "20", "aria-valuemax": "80" } });
        lower = split.createDiv({ cls: "tasktime-task-pane tasktime-cycle-panel" });
        this.resizePanes(split, upper, divider, lower, false);
      } else upper.addClass("tasktime-fill-pane");
      const stats = drawCycle(upper, controls, context, period, today, nowMin, display);
      if (legendScroll) {
        const legend = upper.querySelector(".tasktime-week-legend");
        if (legend) legend.scrollLeft = legendScroll;
      }
      if (lower) {
        lower.setAttribute("data-panel", this.plugin.data.cyclePanelMode);
        drawCyclePanel(lower, context, period, stats, display, today, nowMin);
        if (continuous && display.selection === "day") {
          drawCycleAgenda(lower, upper, context, period.days, today, nowMin, offsets.agenda, day => {
            this.date = this.renderedDate = day;
            display.lastClick = undefined;
            updatePeriodNav(root, day, "cycle", period, this.plugin.data.cyclePeriod);
          });
        } else {
          if (continuous) {
            const week = context.displayedDays;
            const later = period.days.slice(period.days.indexOf(week[week.length - 1]) + 1);
            if (later.length) drawCycleAgenda(lower, upper, context, later, today, nowMin, 0);
          }
          lower.scrollTop = offsets[this.plugin.data.cyclePanelMode];
        }
      }
      if (navFocus && !retained?.contains(active)) root.querySelector<HTMLElement>('[data-tt-nav="' + navFocus + '"]')?.focus({ preventScroll: true });
      if (focusedDate) upper.querySelector<HTMLElement>('[data-cycle-date="' + focusedDate + '"]')?.focus({ preventScroll: true });
      split.onkeydown = event => {
        if (event.key !== "Escape" || this.busy || !display.selection) return;
        // Obsidian can prevent Escape before it reaches a focused calendar button.
        if (event.defaultPrevented) {
          const focused = root.ownerDocument.activeElement;
          if (!focused || event.target !== focused || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
              !(focused.classList.contains("tasktime-cycle-week") || focused.classList.contains("tasktime-cycle-cell"))) return;
        }
        event.stopPropagation();
        event.preventDefault();
        clearCycleSelection(context, display);
      };
      upper.scrollTop = display.scroll ?? upperScroll;
      if (display.scroll === undefined && (display.resetPanel || this.cycleDisplay.reveal)) {
        const cell = upper.querySelector<HTMLElement>('[data-cycle-date="' + this.date + '"]');
        const target = cell?.getBoundingClientRect();
        const bounds = upper.getBoundingClientRect();
        // Center the date in the visible area below the sticky legend or calendar headings.
        const ruler = upper.querySelector<HTMLElement>(".tasktime-cycle-ruler") ??
          upper.querySelector<HTMLElement>(".tasktime-cycle-weekdays");
        const card = cell?.closest(".tasktime-cycle-card");
        const inset = ruler?.offsetHeight ?? (card?.closest(".is-mobile")
          ? (card.querySelector("h4")?.offsetHeight ?? 0) + (card.querySelector<HTMLElement>(".tasktime-cycle-card-row")?.offsetHeight ?? 0) : 0);
        if (target && (target.top < bounds.top + inset || target.bottom > bounds.bottom)) {
          upper.scrollTop += target.top - bounds.top - inset - Math.max(0, (upper.clientHeight - inset - target.height) / 2);
        }
      }
      display.scroll = undefined;
      display.resetPanel = display.reveal = false;
      return;
    }
    if (this.minimalBlocks && !this.minimalWeekTasks) {
      const split = root.createDiv({ cls: "tasktime-split tasktime-minimal-blocks" });
      const pane = split.createDiv({ cls: "tasktime-clock-pane tasktime-fill-pane tasktime-calendar-expanded tasktime-vertical-pane" });
      this.renderWeek(pane, nowMin, today, mode === "day");
      return;
    }

    const side = this.showTasks && panelSide(root, this.plugin.data.desktopTaskPanel);
    const data = this.plugin.data;
    const dates = this.mode === "week" ? this.displayedDays : [this.date];
    const showLegend = data[legendKey(root.ownerDocument)];
    this.blockHighlight.untimed = data.activityColorsEnabled && showLegend ? [
      ...(this.hideAllDay ? [] : dates.flatMap(day => this.plugin.getAllDay(day))),
      ...(this.mode === "week" && data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks ?
        this.plugin.getWeeklyTasks(weekStart(dates[0], data.weekStartsOn)) : []),
    ] : [];

    if (this.mode === "week") {
      const weeklyTasks = !this.groupedWeekTasks && !this.minimalBlocks && data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks;
      if (!this.minimalBlocks && data.weekLayout === "list") {
        activityLegend(root, dates, Object.fromEntries(dates.map(day => [day, this.plugin.getPlan(day)])),
          enabledActivityColors(data), 0, 1440, this.blockHighlight, showLegend);
        const list = root.createDiv({ cls: "tasktime-task-pane tasktime-week-list-only" });
        this.drawWeekList(list, nowMin, today); list.scrollTop = listScroll;
      } else {
        if (weeklyTasks && !side) this.drawWeeklyNoteTasks(root);
        const split = root.createDiv({ cls: "tasktime-split tasktime-week-split" });
        if (this.minimalBlocks) split.addClass("tasktime-minimal-blocks");
        const upper = split.createDiv({ cls: "tasktime-clock-pane" });

        if (this.showTasks) {
          const divider = split.createDiv({ cls: "tasktime-divider", attr: { role: "separator", tabindex: "0", "aria-orientation": "horizontal", "aria-label": "Resize weekly schedule and task list", "aria-valuemin": "20", "aria-valuemax": "80" } });
          const lower = split.createDiv({ cls: "tasktime-task-pane" });
          this.resizePanes(split, upper, divider, lower, true);
          if (side && weeklyTasks) this.drawWeeklyNoteTasks(lower);
          const lists = new PlannerTaskLists(this.renderContext);
          if (this.groupedWeekTasks) lists.drawWeekList(lower, nowMin, today);
          else lists.drawSelectedDay(lower, dates.includes(this.date) ? this.date : dates[0], nowMin, today);
          lower.scrollTop = listScroll;
        } else {
          upper.classList.add("tasktime-fill-pane");
          upper.addClass("tasktime-calendar-expanded");
        }
        upper.addClass("tasktime-vertical-pane");
        this.renderWeek(upper, nowMin, today);
        upper.scrollTop = upperScroll;
      }
      return;
    }

    const isToday = this.date === today;
    const plan = this.plugin.getPlan(this.date);
    if (this.plugin.data.daySlicesEnabled && this.date >= today) {
      drawDaySlices(root, this.plugin.data, plan, isToday ? nowMin : null, this.slicesOpen, open => { this.slicesOpen = open; });
    }

    const split = root.createDiv({ cls: "tasktime-split" });
    const upper = split.createDiv({ cls: "tasktime-clock-pane" });
    if (this.showTasks) {
      const divider = split.createDiv({ cls: "tasktime-divider", attr: { role: "separator", tabindex: "0", "aria-orientation": "horizontal", "aria-label": "Resize clock and task list", "aria-valuemin": "20", "aria-valuemax": "80" } });
      const lower = split.createDiv({ cls: "tasktime-task-pane" });
      this.resizePanes(split, upper, divider, lower, false);
      lower.addClass("tasktime-day-panel");
      this.drawList(lower, plan, isToday ? nowMin : null);
      if (navFocus === "day-close") lower.querySelector<HTMLElement>(".tasktime-day-close")?.focus({ preventScroll: true });

    } else {
      upper.classList.add("tasktime-fill-pane");
      if (this.plugin.data.dayLayout !== "circle") upper.addClass("tasktime-calendar-expanded");
    }

    upper.addClass("tasktime-day-calendar");
    if (isToday && data.nowNext[data.dayLayout]) this.drawPills(upper, plan, nowMin);
    if (this.plugin.data.dayLayout === "circle") {
      if (!this.showTasks) this.drawAllDay(upper, this.date);
      const { from, to } = visibleHours(activeDayHours(this.plugin.data));
      this.clockActivities = activityLegend(upper, [this.date], { [this.date]: plan }, enabledActivityColors(this.plugin.data),
        from, to, this.blockHighlight, this.plugin.data[legendKey(root.ownerDocument)]);
      const half = to <= 720 ? 0 : from >= 720 ? 1 : this.half ?? (isToday && nowMin >= 720 ? 1 : 0);
      const tight = this.showTasks && !side && upper.clientHeight > 0 && upper.clientHeight < 460;
      if (!tight) this.tightTimeline = false;
      const expanded = tight ? this.tightTimeline : this.showCircleTimeline;
      const reserve = data.showDayTimeline ? (expanded ? 154 : 44) : 0;
      const occupied = Array.from(upper.children).reduce((sum, node) => sum + node.clientHeight + 12, 0);
      this.drawClock(upper, plan, half, isToday ? nowMin : null, Math.max(200, upper.clientHeight - occupied - reserve - 34));
      if (this.plugin.data.showDayTimeline) {
        const toggle = upper.createEl("button", { cls: "tasktime-timeline-toggle",
          text: `${expanded ? "▾" : "▸"} Timeline`, attr: { "aria-expanded": String(expanded) } });
        toggle.onclick = () => {
          if (tight) this.tightTimeline = !expanded;
          else this.showCircleTimeline = !expanded;
          this.render();
        };
        if (expanded) this.drawTimeline(upper, plan, isToday ? nowMin : null);
      }
    }

    if (this.plugin.data.dayLayout !== "circle") {
      upper.addClass("tasktime-vertical-pane");
      this.renderWeek(upper, nowMin, today, true);
    }
    const list = root.querySelector(".tasktime-task-pane");
    if (list) list.scrollTop = listScroll;
    upper.scrollTop = upperScroll;
  }

  private resizePanes(split: HTMLElement, upper: HTMLElement, divider: HTMLElement, lower: HTMLElement, weekly: boolean) {
    const side = panelSide(this.contentEl, this.plugin.data.desktopTaskPanel);
    if (side) resizeSidePanel(this.renderContext, split, divider, side);
    else resizePlannerPanes(this.renderContext, split, upper, divider, lower, weekly);
  }

  private closeWeekTasks(day?: string) {
    if (this.busy || this.mode !== "week") return;
    this.showTasks = false;
    this.render();
    if (!this.minimalBlocks) void this.plugin.persist();
    const selector = day ? '[aria-label="Show tasks for ' + day + '"]' : ".tasktime-week-number";
    this.contentEl.querySelector<HTMLElement>(selector)?.focus({ preventScroll: true });
  }

  private openWeekTasks(day?: string) {
    const days = this.displayedDays;
    if (this.mode !== "week" || this.busy || (day !== undefined && !days.includes(day))) return;
    const grouped = day === undefined;
    const selected = days.includes(this.date) ? this.date : days[0];
    if (this.showTasks && this.groupedWeekTasks === grouped && (grouped || day === selected)) {
      this.closeWeekTasks(day);
      return;
    }
    // A short page can straddle two weeks. Selecting a header must not page the grid.
    if (weekStep(this.plugin.data) < 7) this.weekPageStart = days[0];
    if (this.groupedWeekTasks !== grouped) {
      const pane = this.contentEl.querySelector(".tasktime-task-pane");
      if (pane) pane.scrollTop = 0;
    }
    this.groupedWeekTasks = grouped;
    if (day !== undefined) this.date = day;
    this.captureSpan = undefined;
    this.half = null;
    const opening = !this.showTasks;
    this.showTasks = true;
    this.render();
    if (opening && !this.minimalBlocks) void this.plugin.persist();
  }

  private selectDate(date: string, selection?: "day" | "week") {
    if (this.mode === "cycle") {
      this.cycleDisplay.selection = selection;
      this.cycleDisplay.resetPanel = true;
      if (!selection) this.cycleDisplay.lastClick = undefined;
      if (this.insights.open) this.cycleDisplay.scroll = undefined;
      if (selection && !this.insights.open && this.plugin.data.hideCyclePanel) {
        this.plugin.data.hideCyclePanel = false;
        void this.plugin.persist();
      }
    }
    this.captureSpan = undefined;
    this.date = date;
    this.weekPageStart = this.mode === "week" && weekStep(this.plugin.data) < 7 ? date : undefined;
    this.half = null;
    this.tlScroll = null;
    this.centerTimeline = true;
    this.syncVisible();
    this.render();
  }

  /** Sync the days currently on screen, if daily-note sync is enabled. */
  private visibleDates() {
    if (this.mode === "cycle") return cyclePeriod(this.date, this.plugin.data).days;
    if (this.mode === "week") {
      // Keep hidden days ready if the user expands the week without navigating.
      const visible = this.displayedDays;
      const week = weekDays(visible[0], this.plugin.data.weekStartsOn);
      return [...new Set([...week, ...visible])];
    }
    return [this.date];
  }

  private syncCycle(period: ReturnType<typeof cyclePeriod>) {
    const key = [this.plugin.data.cyclePeriod, period.start, period.end, this.plugin.data.weekStartsOn, this.plugin.data.weeklyTasksEnabled].join("/");
    if (key === this.loadedCycle) return;
    this.loadedCycle = key;
    this.cycleDisplay.reveal = true;
    void this.plugin.syncDays(this.plugin.data.cyclePeriod === "month" ? this.visibleDates() : period.days);
  }

  private syncVisible() {
    if (this.insights.open) {
      this.loadedCycle = "";
      return;
    }
    if (this.mode === "cycle") return this.syncCycle(cyclePeriod(this.date, this.plugin.data));
    if (this.mode === "day") void this.plugin.syncDay(this.date);
    else void this.plugin.syncDays(this.visibleDates());
  }

  private drawNav(root: HTMLElement, isToday: boolean) {
    this.headerInUse = this.hasMobileHeader();
    const context = this.renderContext;
    if (this.mobileLayoutAction) {
      const { icon, name } = headerLayout(context);
      const action = this.mobileLayoutAction;
      if (action.getAttribute("data-tt-layout-icon") !== icon) {
        setIcon(action, icon);
        action.setAttribute("data-tt-layout-icon", icon);
      }
      action.setAttribute("aria-label", this.insights.open ? name : "Schedule layout · " + name);
    }
    renderPlannerToolbar(context, root, isToday, this.headerInUse);
    if (this.headerInUse && root.ownerDocument.body.classList.contains("has-native-chrome")) {
      // Native chrome caches the three-dot menu by view type and version. TaskTime
      // switches tabs within one ItemView. Older hosts may lack this internal hook.
      const header = this as ItemView & { moreButton?: { setMenuVersion?(version: string): void } };
      header.moreButton?.setMenuVersion?.(paneMenuVersion(context, this.leaf.getViewState?.().pinned));
    }
  }

  /** Palette navigation preserves the selected date unless Today is requested. */
  showPlanner(target: PlannerTarget) {
    if (this.busy) return;
    if (target === "month") target = "cycle-month";
    if ((target === "cycle" || target === "cycle-month") && !this.plugin.data.cycleEnabled) return;
    if (target === "week-horizontal" && !this.plugin.data.enableWeekHorizontal) return;
    if (target === "day-timeline" && !this.plugin.data.showDayTimeline) return;
    if (target === "previous" || target === "next") {
      movePeriod(this.renderContext, target === "previous" ? -1 : 1);
      return;
    }
    if (target === "today") { this.selectDate(dateKey(new Date())); return; }
    this.insights.close();
    this.minimalBlocks = false;
    const previousDay = this.plugin.data.dayLayout, previousWeek = this.plugin.data.weekLayout;
    if (target.startsWith("day-")) {
      this.mode = "day";
      this.plugin.data.dayLayout = target === "day-blocks" ? "blocks" : target === "day-vertical" ? "vertical" : "circle";
      if (target === "day-timeline") this.tightTimeline = this.showCircleTimeline = true;
    } else if (target.startsWith("week-")) {
      this.mode = "week";
      this.plugin.data.weekLayout = target === "week-blocks" ? "blocks" : target === "week-list" ? "list" : target === "week-horizontal" ? "horizontal" : "vertical";
    } else if (target === "cycle-month") {
      this.mode = "cycle";
      this.plugin.data.cyclePeriod = "month";
      this.cycleDisplay.selection = "day";
      this.cycleDisplay.resetPanel = true;
      this.cycleDisplay.reveal = true;
      void this.plugin.persist();
    } else this.mode = "cycle";
    this.captureSpan = undefined;
    this.weekScroll = null; this.tlScroll = null; this.horizontalWeekScroll = null;
    this.centerTimeline = true;
    this.syncVisible(); this.render();
    if (target === "day-timeline") this.contentEl.querySelector<HTMLElement>(".tasktime-tl-scroll")?.scrollIntoView?.({ block: "nearest" });
    if (previousDay !== this.plugin.data.dayLayout || previousWeek !== this.plugin.data.weekLayout) void this.plugin.persist();
  }

  /** Explicitly opening the clock returns to today and the current time. */
  showToday() {
    this.insights.close();
    this.minimalBlocks = false;
    this.mode = "day"; this.centerTimeline = true;
    this.focusCapture(dateKey(new Date()));
  }

  private setZoom(value: number, point?: ZoomPoint) {
    if (this.busy || this.mode === "cycle") return;
    const next = clampZoom(value);
    if (Math.abs(next - this.zoom) < 0.001) return;
    let layout = this.minimalBlocks ? "blocks" : this.mode === "week" ? this.plugin.data.weekLayout : this.plugin.data.dayLayout;
    if (layout === "circle" && point) {
      const timeline = this.contentEl.querySelector<HTMLElement>(".tasktime-tl-scroll");
      const r = timeline?.getBoundingClientRect();
      if (r && point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom) layout = "horizontal";
    }
    const selector = layout === "circle" ? ".tasktime-dial-viewport" : layout === "vertical" || layout === "blocks" ? ".tasktime-week-body" : this.mode === "week" ? ".tasktime-week-horizontal" : ".tasktime-tl-scroll";
    const hosts = Array.from(this.contentEl.querySelectorAll<HTMLElement>(selector));
    const host = point ? hosts.find((el) => { const r = el.getBoundingClientRect(); return point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom; }) ?? hosts[0] : hosts[0];
    const rect = host?.getBoundingClientRect();
    const x = host ? point && rect ? point.x - rect.left : host.clientWidth / 2 : 0;
    const y = host ? point && rect ? point.y - rect.top : host.clientHeight / 2 : 0;
    const fixed = weekFixedWidth(this.hideAllDay, host?.classList.contains("is-compact-all-day"));
    const timeX = layout === "horizontal" && this.mode === "week" ? Math.max(0, x - fixed) : x;
    const left = zoomScroll(host?.scrollLeft ?? 0, timeX,
      layout === "horizontal" ? horizontalZoom(this.zoom) : this.zoom,
      layout === "horizontal" ? horizontalZoom(next) : next);
    const hours = activeDayHours(this.plugin.data);
    const { from, to } = visibleHours(hours);
    const verticalScale = (zoom: number) => fittedVerticalScale(to - from, host?.clientHeight ?? 0,
      zoom, !!hours?.hideOutsideHours, WEEK_HOUR_PX / 60);
    const top = zoomScroll(host?.scrollTop ?? 0, y,
      layout === "vertical" ? verticalScale(this.zoom) : this.zoom,
      layout === "vertical" ? verticalScale(next) : next);
    this.zoom = next;
    saveZoom(this.plugin.app, this.mode, next, this.mobileZoom);
    this.centerTimeline = false;
    this.render();
    this.contentEl.querySelectorAll<HTMLElement>(selector).forEach((el) => {
      if (layout !== "vertical") el.scrollLeft = left;
      if (layout !== "horizontal") el.scrollTop = top;
    });
    if (layout === "horizontal") { this.tlScroll = left; this.horizontalWeekScroll = left; }
    else if (layout === "vertical" || layout === "blocks") this.weekScroll = top;
    else this.dialScroll = { left, top };
  }

  private positionTimeline() {
    if (!this.centerTimeline || this.mode !== "day") return;
    const scroll = this.contentEl.querySelector<HTMLElement>(".tasktime-tl-scroll");
    if (!scroll || scroll.clientWidth <= 0) return;
    const now = new Date();
    const minute = this.date === dateKey(now) ? now.getHours() * 60 + now.getMinutes() : 9 * 60;
    const { from, to } = visibleHours(activeDayHours(this.plugin.data));
    const trackWidth = scroll.querySelector<HTMLElement>(".tasktime-tl")?.getBoundingClientRect().width ?? scroll.scrollWidth;
    scroll.scrollLeft = timelineScrollFor((minute - from) * trackWidth / (to - from), scroll.clientWidth, trackWidth);
    this.tlScroll = scroll.scrollLeft; this.centerTimeline = false;
  }

  /** Keep a slot preview only while its task dialog is open. */
  private previewCapture(date: string, start?: number, duration = 30) {
    const changed = this.date !== date;
    this.date = date;
    this.captureSpan = start === undefined ? undefined : { start, duration };
    if (changed) { this.half = null; this.centerTimeline = true; this.syncVisible(); }
    if (start !== undefined) this.half = start >= 720 ? 1 : 0;
    this.render();
    const selection = this.captureSpan;
    return () => {
      // A picker can close after its replacement editor has opened.
      if (!selection || this.captureSpan !== selection) return;
      this.captureSpan = undefined;
      this.render();
    };
  }

  focusCapture(date = this.date, start?: number, duration = 30, plainBullet?: boolean, name?: string) {
    const clear = this.previewCapture(date, start, duration);
    if (start !== undefined) this.plugin.openActivityModal(date, undefined, { start, duration, plainBullet, name, fromSelection: true }, undefined, clear);
  }

  private renderWeek(root: HTMLElement, nowMin: number, today: string, singleDay = false) { return new PlannerCalendarBindings(this.renderContext).renderWeek(root, nowMin, today, singleDay); }

  private renderDial(root: HTMLElement, plan: Activity[], half: 0 | 1, nowMin: number | null, available: number) { return new PlannerCalendarBindings(this.renderContext).renderDial(root, plan, half, nowMin, available); }

  private drawTimeline(root: HTMLElement, plan: Activity[], nowMin: number | null) { return new PlannerCalendarBindings(this.renderContext).drawTimeline(root, plan, nowMin); }

  private drawClock(parent: HTMLElement, plan: Activity[], half: 0 | 1, nowMin: number | null, available: number) {
    const root = parent.createDiv({ cls: "tasktime-clock-stage" });
    const controls = root.createDiv({ cls: "tasktime-nav tasktime-circle-controls" });
    const time = nowMin === null ? null : formatClock(nowMin, this.plugin.data.clockFormat);
    const now = controls.createEl("button", {
      cls: time ? "tasktime-clock-now tasktime-clock" : "tasktime-clock-now",
      text: time ?? "Now",
      attr: { "aria-label": time ? `${time} · Jump to now` : "Jump to now" },
    });
    plannerTooltip(now, "Jump to now");
    now.onclick = () => { this.tightTimeline = this.showCircleTimeline = true; this.selectDate(dateKey(new Date())); };

    const data = this.plugin.data;
    const { from, to } = visibleHours(activeDayHours(data));
    const group = controls.createDiv({ cls: "tasktime-half", attr: { role: "group", "aria-label": "Clock ring hours" } });
    for (const label of ["AM", "PM", "24h"] as const) {
      const hours = label === "24h" ? 24 : 12;
      const selected = hours === data.ringHours && (hours === 24 || (half === 0 ? "AM" : "PM") === label);
      const button = group.createEl("button", { text: label, attr: { "aria-pressed": String(selected) } });
      button.disabled = (label === "AM" && from >= 720) || (label === "PM" && to <= 720);
      button.onclick = () => {
        if (hours === 12) this.half = label === "PM" ? 1 : 0;
        const changed = hours !== data.ringHours;
        data.ringHours = hours;
        this.render();
        if (changed) void this.plugin.persist();
      };
    }

    this.renderDial(root, plan, half, nowMin, available);
    const dial = root.querySelector<HTMLElement>(".tasktime-dial");
    if (!dial) return;
    const corner = clockCornerSpace(controls.clientWidth, dial.offsetWidth, controls.offsetHeight + 2);
    const fits = dial.offsetHeight <= (root.querySelector(".tasktime-dial-viewport")?.clientHeight ?? 0)
      && corner >= Math.max(now.offsetWidth, group.offsetWidth) + 2;
    controls.classList.toggle("is-inset", fits);
  }

  private drawPills(root: HTMLElement, plan: ReturnType<TaskTimePlugin["getPlan"]>, nowMin: number) { return new PlannerTaskLists(this.renderContext).drawPills(root, plan, nowMin, (start, duration) => new PlannerCalendarBindings(this.renderContext).createEntry(this.date, start, duration)); }

  private drawAllDay(...args: Parameters<PlannerContext["drawAllDay"]>) { return new PlannerTaskLists(this.renderContext).drawAllDay(...args); }

  private drawWeeklyNoteTasks(root: HTMLElement) { return new PlannerTaskLists(this.renderContext).drawWeeklyNoteTasks(root); }

  private drawWeekList(root: HTMLElement, nowMin: number, today: string) { return new PlannerTaskLists(this.renderContext).drawWeekList(root, nowMin, today); }

  private bindDayListTarget(group: HTMLElement, day: string) { return new PlannerTaskLists(this.renderContext).bindDayListTarget(group, day); }

  private taskActions(row: HTMLElement, controls: HTMLElement, date: string, task: Activity) { return new PlannerTaskLists(this.renderContext).taskActions(row, controls, date, task); }

  private drawTaskListHeader(root: HTMLElement, date: string, title: string) { return new PlannerTaskLists(this.renderContext).drawTaskListHeader(root, date, title); }

  private drawList(root: HTMLElement, plan: ReturnType<TaskTimePlugin["getPlan"]>, nowMin: number | null, date = this.date) { return new PlannerTaskLists(this.renderContext).drawList(root, plan, nowMin, date); }
}
