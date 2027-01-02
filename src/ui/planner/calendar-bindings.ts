import { activityDisplay } from "../../core/config";
import { mobileUI } from "../mobile";
import { pickCategory } from "./category-picker";
import { weeklyKey, weekNumber, weekStart } from "../../domain/weekly";
import { enabledActivityColors, legendKey } from "../activity-tint";
import { paintPalette, saveStroke } from "./paint-palette";
import { activeDayHours, visibleHours } from "../../domain/hours";
import type { Activity } from "../../core/types";
import { dateKey } from "../../domain/plan";
import { weekFixedWidth } from "../calendar/fit";
import { drawDial } from "../calendar/dial";
import { drawTimeline } from "../calendar/timeline";
import { WEEK_HOUR_PX, drawWeek } from "../calendar/week";
import type { PlannerContext } from "./context";
type CalendarContext = Pick<PlannerContext, "groupedWeekTasks" | "openWeekTasks" | "showTasks" | "minimalBlocks" | "brush" | "clockActivities" | "blockHighlight" | "displayedDays" | "date" | "plugin" | "zoom" | "captureSpan" | "priorityTags" | "hideAllDay" | "expandedAllDay" | "childDisclosure" | "drawAllDay" | "previewCapture" | "focusCapture" | "mode" | "selectDate" | "busy" | "dirty" | "render" | "horizontalWeekScroll" | "horizontalWeekTop" | "focusNow" | "weekScroll" | "half" | "contentEl" | "dialScroll" | "dayTimelineObserver" | "centerTimeline" | "tlScroll" | "positionTimeline">;

/** Adapts view state and plugin actions to the calendar renderers and restores scroll. */
export class PlannerCalendarBindings {
  constructor(private context: CalendarContext) { }
  createEntry(day: string, start: number, duration: number) {
    const { plugin } = this.context;
    const rules = enabledActivityColors(plugin.data);
    if (!rules?.length) return this.context.focusCapture(day, start, duration);
    pickCategory(plugin, rules, day, start, duration,
      (event, title) => this.context.focusCapture(day, start, duration, event, title),
      this.context.previewCapture(day, start, duration));
  }

  renderWeek(root: HTMLElement, nowMin: number, today: string, singleDay = false) {
    const days = singleDay ? [this.context.date] : this.context.displayedDays;

    const plans: Record<string, Activity[]> = {};
    for (const day of days) plans[day] = this.context.plugin.getPlan(day);

    const { brush, plugin, minimalBlocks } = this.context;
    const blocks = minimalBlocks || (singleDay ? plugin.data.dayLayout : plugin.data.weekLayout) === "blocks";
    const hideAllDay = minimalBlocks || this.context.hideAllDay || (singleDay && this.context.showTasks);
    const isHorizontal = !minimalBlocks && !singleDay && plugin.data.enableWeekHorizontal && plugin.data.weekLayout === "horizontal";
    const display = activityDisplay(plugin.data, blocks ? "blocks" : isHorizontal ? "horizontal" : "vertical");
    if (blocks && !minimalBlocks) paintPalette(root, this.context, Object.values(plans).flat());
    const create = (day: string, start: number, duration: number) => this.createEntry(day, start, duration);
    const clipboard = blocks && (minimalBlocks || !brush.open) ? plugin.blockClipboard?.actions(singleDay) : undefined;
    drawWeek(root, {
      clipboard,
      weeklyTarget: !minimalBlocks && !singleDay && plugin.data.weeklyTasksEnabled && !plugin.data.hideWeeklyNoteTasks
        ? weeklyKey(weekStart(days[0], plugin.data.weekStartsOn)) : undefined,
      paint: blocks && !minimalBlocks && brush.open ? {
        save: (day, start, duration) => {
          if (brush.name.trim() || brush.tag) void saveStroke(brush, plugin, day, start, duration);
          else create(day, start, duration);
        },
      } : undefined,
      quickAdd: !blocks && !!enabledActivityColors(plugin.data)?.length,
      showDayHeaders: !singleDay,
      weekendDays: this.context.plugin.data.weekendDays,
      shadeWeekends: !singleDay && this.context.plugin.data.shadeWeekends,
      gridInterval: this.context.plugin.data.gridInterval,
      zoom: this.context.zoom,
      selection: this.context.captureSpan ? { date: this.context.date, ...this.context.captureSpan } : undefined,
      layout: isHorizontal ? "horizontal" : "vertical",
      blockShape: this.context.plugin.data.blockShape,
      blockDensity: this.context.plugin.data.blockDensity,
      blockSpacing: this.context.plugin.data.blockSpacing,
      ...display,
      minimalBlocks,
      blockLabelMode: minimalBlocks && display.blockLabelMode !== "none" ? "icon" : display.blockLabelMode,
      connectBlocks: !minimalBlocks && plugin.data.connectBlocks,
      showBlockProgress: this.context.plugin.data.showBlockProgress,
      showActivityLegend: !minimalBlocks && plugin.data[legendKey(this.context.contentEl.ownerDocument)],
      blockHighlight: minimalBlocks ? undefined : this.context.blockHighlight,
      blockSize: !blocks ? undefined : singleDay ? plugin.data.blockDurations.day || 10 : plugin.data.blockDurations.week || 60,
      onLink: (day, target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day),
      days,
      plans,
      activityColors: enabledActivityColors(plugin.data),
      priorityTags: this.context.priorityTags,
      hours: activeDayHours(this.context.plugin.data),
      clockFormat: this.context.plugin.data.clockFormat,
      todayKey: today,
      nowMin,
      hideAllDay,
      childDisclosure: (day, id) => this.context.childDisclosure(day, id),
      expandedAllDay: this.context.expandedAllDay,
      renderAllDay: hideAllDay ? undefined : this.context.drawAllDay,
      onToAllDay: (from, id, to) => this.context.plugin.moveTimedToAllDay(from, id, to),
      onAllDayDrop: (from, id, day, span) => this.context.plugin.moveAllDay(from, id, day, span.start, span.duration),
      onMenu: (point, day, task) => plugin.showTaskMenu(point, day, task, clipboard && (() => clipboard.copy(day, task))),
      onChildDone: (day, id, line, done) => this.context.plugin.markChildDone(day, id, line, done),
      onOpen: (date, a) => this.context.plugin.openActivityModal(date, a),
      onNew: create,
      onCopy: (from, id, to, start) => void this.context.plugin.copyActivity(from, id, to, start),
      onMove: (from, id, to, start, duration) =>
        void this.context.plugin.moveActivityToDay(from, id, to, start, duration),
      weekTasks: singleDay ? undefined : {
        number: weekNumber(days[0], plugin.data.weekStartsOn).week,
        selected: this.context.groupedWeekTasks,
        open: () => this.context.openWeekTasks(),
      },
      taskDay: !singleDay && this.context.showTasks && !this.context.groupedWeekTasks ? (days.includes(this.context.date) ? this.context.date : days[0]) : undefined,
      onOpenDay: date => this.context.openWeekTasks(date),
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      },
    });

    const horizontal = !singleDay && root.querySelector<HTMLElement>(".tasktime-week-horizontal");
    if (horizontal) {
      if (mobileUI(root.ownerDocument) && this.context.horizontalWeekScroll === null) {
        const { from, to } = visibleHours(activeDayHours(plugin.data));
        const track = horizontal.querySelector<HTMLElement>(".tasktime-tl-track");
        const width = track?.getBoundingClientRect().width ?? 0;
        const visible = horizontal.clientWidth - weekFixedWidth(hideAllDay, horizontal.classList.contains("is-compact-all-day"));
        const minute = days.includes(today) ? nowMin : 9 * 60;
        horizontal.scrollLeft = Math.max(0, (minute - from) * width / (to - from) - visible / 2);
      } else horizontal.scrollLeft = this.context.horizontalWeekScroll ?? 0;
      horizontal.scrollTop = this.context.horizontalWeekTop;
    }
    const body = root.querySelector<HTMLElement>(".tasktime-week-body");
    if (body) {
      const hourPx = Number(body.getAttribute("data-hour-px")) || WEEK_HOUR_PX * this.context.zoom;
      const minutesFromStart = nowMin - visibleHours(activeDayHours(this.context.plugin.data)).from;
      if (this.context.focusNow) this.context.weekScroll = Math.max(0, (minutesFromStart / 60) * hourPx - (body.clientHeight || 176) / 2);
      this.context.focusNow = false;
      const lead = body.classList.contains("tasktime-block-grid") ? Math.min(2 * hourPx, body.clientHeight / 2) : 2 * hourPx;
      body.scrollTop = this.context.weekScroll ?? Math.max(0, (minutesFromStart / 60) * hourPx - lead);
    }
  }

  renderDial(root: HTMLElement, plan: Activity[], half: 0 | 1, nowMin: number | null, available: number) {
    drawDial(root, {
      onLink: (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date),
      available,
      ...activityDisplay(this.context.plugin.data, "clock"),
      date: this.context.date,
      onMenu: (point, task) => this.context.plugin.showTaskMenu(point, this.context.date, task),
      onToAllDay: (id, to) => this.context.plugin.moveTimedToAllDay(this.context.date, id, to),
      onAllDayDrop: (from, id, span) => this.context.plugin.moveAllDay(from, id, this.context.date, span.start, span.duration),
      zoom: this.context.zoom, selection: this.context.captureSpan,
      plan,
      trackActivity: this.context.clockActivities,
      activityColors: enabledActivityColors(this.context.plugin.data),
      priorityTags: this.context.priorityTags,
      hours: activeDayHours(this.context.plugin.data),
      clockFormat: this.context.plugin.data.clockFormat,
      half,
      pastDay: this.context.date < dateKey(new Date()),
      ringHours: this.context.plugin.data.ringHours,
      clockTickInterval: this.context.plugin.data.clockTickInterval,
      clockLabelInterval: this.context.plugin.data.clockLabelInterval,
      nowMin,
      onOpen: (a) => this.context.plugin.openActivityModal(this.context.date, a),
      quickAdd: !!enabledActivityColors(this.context.plugin.data)?.length,
      onNew: (start, duration) => this.createEntry(this.context.date, start, duration),
      onCopy: (id, start) => void this.context.plugin.copyActivity(this.context.date, id, this.context.date, start),
      onMove: (id, start, duration) => void this.context.plugin.moveActivity(this.context.date, id, start, duration),
      onHalf: (half) => {
        this.context.half = half;
        // The drag repaints only the dial, so keep the AM/PM buttons in step
        // without rebuilding the whole view (which would end the drag).
        this.context.contentEl.querySelectorAll<HTMLButtonElement>(".tasktime-half button")
          .forEach((b, i) => b.setAttribute("aria-pressed", String(i === half)));
      },
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      },
    });
    const viewport = root.querySelector<HTMLElement>(".tasktime-dial-viewport");
    if (viewport) { viewport.scrollLeft = this.context.dialScroll.left; viewport.scrollTop = this.context.dialScroll.top; }
  }

  drawTimeline(root: HTMLElement, plan: Activity[], nowMin: number | null) {
    const scroll = drawTimeline(root, {
      date: this.context.date,
      ...activityDisplay(this.context.plugin.data, "horizontal"),
      gridInterval: this.context.plugin.data.gridInterval,
      onMenu: (point, task) => this.context.plugin.showTaskMenu(point, this.context.date, task),
      onToAllDay: (id, to) => this.context.plugin.moveTimedToAllDay(this.context.date, id, to),
      onAllDayDrop: (from, id, span) => this.context.plugin.moveAllDay(from, id, this.context.date, span.start, span.duration),
      zoom: this.context.zoom, selection: this.context.captureSpan,
      onLink: (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date),
      pastDay: this.context.date < dateKey(new Date()),
      plan,
      trackActivity: this.context.clockActivities,
      activityColors: enabledActivityColors(this.context.plugin.data),
      priorityTags: this.context.priorityTags,
      hours: activeDayHours(this.context.plugin.data),
      clockFormat: this.context.plugin.data.clockFormat,
      nowMin,
      onOpen: (a) => this.context.plugin.openActivityModal(this.context.date, a),
      quickAdd: !!enabledActivityColors(this.context.plugin.data)?.length,
      onNew: (start, duration) => this.createEntry(this.context.date, start, duration),
      onCopy: (id, start) => void this.context.plugin.copyActivity(this.context.date, id, this.context.date, start),
      onMove: (id, start, duration) => void this.context.plugin.moveActivity(this.context.date, id, start, duration),
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      },
    });
    // The timeline viewport can change independently of the outer leaf (theme
    // padding, scrollbar gutters, and sidebar reveal). Rebuild geometry from
    // its actual width so labels, bars and pointer coordinates stay in sync.
    if (typeof ResizeObserver !== "undefined") {
      let width = scroll.clientWidth;
      this.context.dayTimelineObserver = new ResizeObserver(() => {
        const nextWidth = scroll.clientWidth;
        if (nextWidth <= 0 || nextWidth === width || !scroll.isConnected) return;
        width = nextWidth;
        this.context.render(); // Defers automatically while a pointer gesture is active.
      });
      this.context.dayTimelineObserver.observe(scroll);
    }
    if (!this.context.centerTimeline) scroll.scrollLeft = this.context.tlScroll ?? 0;
    this.context.positionTimeline();
    // A newly revealed sidebar may not have a measurable width until the next frame.
    if (this.context.centerTimeline) this.context.contentEl.ownerDocument.defaultView?.requestAnimationFrame(() => this.context.positionTimeline());

  }
}
