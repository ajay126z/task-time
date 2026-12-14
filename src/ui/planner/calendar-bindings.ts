import { moment } from "../../integrations/moment";

import type { Activity } from "../../core/types";
import { addDays, dateKey, parseKey } from "../../domain/plan";
import { weekStart } from "../../domain/weekly";
import { drawDial } from "../calendar/dial";
import { drawTimeline } from "../calendar/timeline";
import { WEEK_HOUR_PX, drawWeek } from "../calendar/week";
import type { PlannerContext } from "./context";
type CalendarContext = Pick<PlannerContext, "date" | "plugin" | "drawEditTools" | "zoom" | "captureSpan" | "priorityTags" | "hideWeekAllDay" | "childDisclosure" | "drawAllDay" | "focusCapture" | "mode" | "selectDate" | "busy" | "dirty" | "render" | "horizontalWeekScroll" | "horizontalWeekTop" | "focusNow" | "weekScroll" | "half" | "contentEl" | "dialScroll" | "dayTimelineObserver" | "centerTimeline" | "tlScroll" | "positionTimeline">;

/** Adapts view state and plugin actions to the calendar renderers and restores scroll. */
export class PlannerCalendarBindings {
  constructor(private context: CalendarContext) { }
  renderWeek(root: HTMLElement, nowMin: number, today: string, singleDay = false) {
    const start = weekStart(this.context.date, this.context.plugin.data.weekStartsOn);
    const days = singleDay ? [this.context.date] : Array.from({ length: 7 }, (_, i) => addDays(start, i));
    if (singleDay) root.createDiv({ cls: "tasktime-week-range", text: moment(parseKey(this.context.date)).format("ddd, D MMM YYYY") });

    const plans: Record<string, Activity[]> = {};
    for (const day of days) plans[day] = this.context.plugin.getPlan(day);

    this.context.drawEditTools(root, !singleDay);
    drawWeek(root, {
      gridInterval: this.context.plugin.data.gridInterval,
      zoom: this.context.zoom,
      selection: this.context.captureSpan ? { date: this.context.date, ...this.context.captureSpan } : undefined,
      layout: singleDay || this.context.plugin.data.weekLayout === "list" || !this.context.plugin.data.enableWeekHorizontal ? "vertical" : this.context.plugin.data.weekLayout,
      onLink: (day, target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day),
      days,
      plans,

      priorityTags: this.context.priorityTags,
      hours: { startHour: this.context.plugin.data.startHour, endHour: this.context.plugin.data.endHour, hideOutsideHours: this.context.plugin.data.hideOutsideHours },
      clockFormat: this.context.plugin.data.clockFormat,
      todayKey: today,
      nowMin,
      hideAllDay: !singleDay && this.context.hideWeekAllDay,
      childDisclosure: (day, id) => this.context.childDisclosure(day, id),
      renderAllDay: !singleDay && this.context.hideWeekAllDay ? undefined : (host, day) => this.context.drawAllDay(host, day),
      onToAllDay: (from, id, to) => this.context.plugin.moveTimedToAllDay(from, id, to),
      onAllDayDrop: (from, id, day, span) => this.context.plugin.moveAllDay(from, id, day, span.start, span.duration),
      onMenu: (point, day, task) => this.context.plugin.showTaskMenu(point, day, task),
      onChildDone: (day, id, line, done) => this.context.plugin.markChildDone(day, id, line, done),
      onOpen: (date, a) => this.context.plugin.openActivityModal(date, a),
      onNew: (date, startMin, duration) =>
        this.context.focusCapture(date, startMin, duration),
      onMove: (from, id, to, start, duration) =>
        void this.context.plugin.moveActivityToDay(from, id, to, start, duration),
      onOpenDay: (date) => { this.context.mode = "day"; this.context.selectDate(date); },
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      },
    });

    if (!singleDay) { const scroll = root.querySelector<HTMLElement>(".tasktime-week-horizontal"); if (scroll) { scroll.scrollLeft = this.context.horizontalWeekScroll; scroll.scrollTop = this.context.horizontalWeekTop; } }
    const body = root.querySelector<HTMLElement>(".tasktime-week-body");
    if (body) {
      const hourPx = Number(body.getAttribute("data-hour-px")) || WEEK_HOUR_PX * this.context.zoom;
      if (this.context.focusNow) this.context.weekScroll = Math.max(0, (nowMin / 60 - (this.context.plugin.data.hideOutsideHours ? this.context.plugin.data.startHour : 0)) * hourPx - (body.clientHeight || 176) / 2);
      this.context.focusNow = false;
      body.scrollTop = this.context.weekScroll ?? Math.max(0, (nowMin / 60 - (this.context.plugin.data.hideOutsideHours ? this.context.plugin.data.startHour : 0)) * hourPx - 2 * hourPx);
    }
  }

  renderDial(root: HTMLElement, plan: Activity[], half: 0 | 1, nowMin: number | null) {
    drawDial(root, {
      onMenu: (point, task) => this.context.plugin.showTaskMenu(point, this.context.date, task),
      onToAllDay: (id, to) => this.context.plugin.moveTimedToAllDay(this.context.date, id, to),
      onAllDayDrop: (from, id, span) => this.context.plugin.moveAllDay(from, id, this.context.date, span.start, span.duration),
      zoom: this.context.zoom, selection: this.context.captureSpan,
      plan,
      priorityTags: this.context.priorityTags,
      hours: { startHour: this.context.plugin.data.startHour, endHour: this.context.plugin.data.endHour, hideOutsideHours: this.context.plugin.data.hideOutsideHours },
      clockFormat: this.context.plugin.data.clockFormat,
      half,
      pastDay: this.context.date < dateKey(new Date()),
      ringHours: this.context.plugin.data.ringHours,
      nowMin,
      onOpen: (a) => this.context.plugin.openActivityModal(this.context.date, a),
      onNew: (start, duration) => this.context.focusCapture(this.context.date, start, duration),
      onMove: (id, start, duration) => void this.context.plugin.moveActivity(this.context.date, id, start, duration),
      onHalf: (half) => {
        this.context.half = half;
        // The drag repaints only the dial, so keep the AM/PM buttons in step
        // without rebuilding the whole view (which would end the drag).
        this.context.contentEl.querySelectorAll<HTMLButtonElement>(".tasktime-half button")
          .forEach((b, i) => b.classList.toggle("is-on", i === half));
      },
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      },
    });
    const viewport = root.querySelector<HTMLElement>(".tasktime-dial-viewport");
    if (viewport) { viewport.scrollLeft = this.context.dialScroll.left; viewport.scrollTop = this.context.dialScroll.top; }
  }

  drawTimeline(root: HTMLElement, plan: Activity[], nowMin: number | null, showHeading = true) {
    if (showHeading) this.context.drawEditTools(root);
    const scroll = drawTimeline(root, {
      gridInterval: this.context.plugin.data.gridInterval,
      onMenu: (point, task) => this.context.plugin.showTaskMenu(point, this.context.date, task),
      onToAllDay: (id, to) => this.context.plugin.moveTimedToAllDay(this.context.date, id, to),
      onAllDayDrop: (from, id, span) => this.context.plugin.moveAllDay(from, id, this.context.date, span.start, span.duration),
      zoom: this.context.zoom, selection: this.context.captureSpan,
      onLink: (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date),
      pastDay: this.context.date < dateKey(new Date()),
      plan,
      priorityTags: this.context.priorityTags,
      hours: { startHour: this.context.plugin.data.startHour, endHour: this.context.plugin.data.endHour, hideOutsideHours: this.context.plugin.data.hideOutsideHours },
      clockFormat: this.context.plugin.data.clockFormat,
      nowMin,
      onOpen: (a) => this.context.plugin.openActivityModal(this.context.date, a),
      onNew: (start, duration) => this.context.focusCapture(this.context.date, start, duration),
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
