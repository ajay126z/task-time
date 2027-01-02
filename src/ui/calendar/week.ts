import { readableTitle } from "../task-links";
import type { BlockActions } from "./block-clipboard";
import type { ActivityDisplay } from "../../core/types";
import { bindEntryKeys } from "../task-actions";
import { applyLane, calendarLanes } from "./lanes";
import { activityLegend } from "./activity-legend";
import { applyActivityTint } from "../activity-tint";
import { mobileUI } from "../mobile";
import { barGrip, gripProjection, selectTouch, touchEdge, touchOrigin } from "./touch-selection";
import { touchSnap } from "./touch-snap";
import { armTimedTouch, positionTouchPreview } from "./touch-hold";
import { bindRangeSelection } from "./range-selection";
import { axisLabel, clockTicks, horizontalTicks } from "./axis";
import { DEFAULT_GRID_INTERVAL } from "../../core/config";
import { moment } from "../../integrations/moment";
import { trackTaskDrag } from "./drag-lifecycle";
import { drawBlockGrid } from "./block-grid";
import type { BlockDuration, GridInterval, TaskTimeData } from "../../core/types";
import { fittedHorizontalScale, fittedVerticalScale, weekFixedWidth } from "./fit";
import { bindTaskTooltip, markRepeat, taskIsPast } from "../task-tooltip";
import { edgeScroll } from "./edge-scroll";
import { calendarTitle } from "../activity-display";
import type { TaskPriority } from "../../core/types";
import { bindTimelineTask } from "./timed-touch";
import type { TaskMenuPoint } from "../task-actions";
import { bindAllDayTimeTarget, timedAllDayHover } from "./all-day-drag";
import { drawChildItems } from "../children-view";
import { outsideHours, visibleHours, hourBoundedPlan } from "../../domain/hours";
import type { DayHours } from "../../domain/hours";
import { clampZoom } from "./zoom";
import { drawTimeline, PX_PER_MIN } from "./timeline";

import type { Activity } from "../../core/types";
import type { Span } from "../../domain/plan";
import {
  applyDrag, findOverlap, formatClock, formatDuration, freeSlotAt, nearestFreeStart, neighbours, parseKey, snap,
  weekdayName,
} from "../../domain/plan";

import { isWeekend } from "../../domain/weekly";

// Week overview: a shared 24h axis with one column per day. Blocks are
// positioned by minutes, so the whole week is readable at a glance. Blocks can
// be dragged to another time or day, and dragged by an edge to resize.

export const WEEK_HOUR_PX = 44;

export interface WeekViewOptions extends Partial<ActivityDisplay> {
  hideAllDay?: boolean;
  childDisclosure?(day: string, id: string): { collapsed: boolean; onChange(collapsed: boolean): void };
  gridInterval?: GridInterval;
  blockSize?: BlockDuration;
  weeklyTarget?: string;
  paint?: { save(day: string, start: number, duration: number): void };
  blockShape?: TaskTimeData["blockShape"];
  blockDensity?: TaskTimeData["blockDensity"];
  blockSpacing?: TaskTimeData["blockSpacing"];
  minimalBlocks?: boolean;
  connectBlocks?: boolean;
  showBlockProgress?: boolean;
  activityColors?: TaskTimeData["activityColors"];
  showActivityLegend?: boolean;
  blockHighlight?: { tag?: string };
  priorityTags?: Record<TaskPriority, string>;
  clipboard?: BlockActions;
  onMenu?(point: TaskMenuPoint, day: string, task: Activity): void;
  onToAllDay?(from: string, id: string, to: string): Promise<boolean>;
  hours?: DayHours;
  expandedAllDay?: string;
  renderAllDay?(host: HTMLElement, day: string, variant?: "count" | "drawer"): void;
  onAllDayDrop?(from: string, id: string, day: string, span: Span): Promise<boolean>;
  onChildDone?(day: string, id: string, line: number, done: boolean): Promise<boolean>;
  zoom?: number;
  quickAdd?: boolean;
  selection?: { date: string; start: number; duration: number };
  layout?: "vertical" | "horizontal";
  onLink?(date: string, target: string, newLeaf: boolean): void;
  days: string[]; // Visible date keys in display order
  showDayHeaders?: boolean;
  weekendDays?: readonly number[];
  shadeWeekends?: boolean;
  plans: Record<string, Activity[]>;
  clockFormat: "24h" | "12h";
  todayKey: string;
  nowMin: number | null;
  onOpen(date: string, a: Activity): void;
  onNew(date: string, start: number, duration: number): void;
  onCopy?(from: string, id: string, to: string, start: number): void;
  onMove(from: string, id: string, to: string, start: number, duration: number): void;
  weekTasks?: { number: number; selected: boolean; open: () => void };
  taskDay?: string;
  onOpenDay(date: string): void;
  onBusy(busy: boolean): void;
}

function weekCorner(parent: HTMLElement, cls: string, tasks: WeekViewOptions["weekTasks"], fallback = "") {
  if (!tasks) return parent.createDiv({ cls, text: fallback });
  const label = "Show all tasks for week " + tasks.number;
  const button = parent.createEl("button", {
    cls: cls + " tasktime-week-number", text: "W" + String(tasks.number).padStart(2, "0"),
    attr: { type: "button", "aria-label": label, title: label, "aria-pressed": String(tasks.selected) },
  });
  button.onclick = tasks.open;
  return button;
}

export function drawWeek(root: HTMLElement, o: WeekViewOptions): void {
  const { from, to } = visibleHours(o.hours);
  const trackActivity = activityLegend(root, o.days, o.plans, o.activityColors, from, to, o.blockHighlight, o.showActivityLegend);
  const weekendClass = (day: string) => o.shadeWeekends && isWeekend(day, o.weekendDays) ? " tasktime-weekend" : "";
  const zoom = clampZoom(o.zoom ?? 1);
  let hourPx = WEEK_HOUR_PX * zoom;
  let pxPerMin = PX_PER_MIN * zoom;
  if (o.layout === "horizontal") {
    const wrap = root.createDiv({ cls: "tasktime-week-horizontal" });
    const mobile = mobileUI(root.ownerDocument);
    const compact = mobile && !o.hideAllDay && wrap.clientWidth > 0 && wrap.clientWidth < 500;
    const fixedWidth = weekFixedWidth(!!o.hideAllDay, compact);
    if (compact) {
      wrap.classList.add("is-compact-all-day");
      if (o.renderAllDay && o.expandedAllDay && o.days.includes(o.expandedAllDay)) {
        const drawer = root.createDiv({ cls: "tasktime-all-day-drawer" });
        root.insertBefore(drawer, wrap);
        o.renderAllDay(drawer, o.expandedAllDay, "drawer");
      }
    }
    if (o.hideAllDay) wrap.classList.add("without-all-day");
    pxPerMin = fittedHorizontalScale(to - from, wrap.clientWidth ? Math.max(80, wrap.clientWidth - fixedWidth) : 0, zoom, PX_PER_MIN, mobile);
    const width = (to - from) * pxPerMin;
    wrap.style.setProperty("--tasktime-week-time-width", `${width}px`);
    const heading = wrap.createDiv({ cls: "tasktime-week-horizontal-heading" });
    const label = weekCorner(heading, "tasktime-week-horizontal-label", o.weekTasks, "Day");
    const fixed = o.hideAllDay ? label : heading.createDiv({ cls: "tasktime-week-horizontal-allday", text: "All-day" });
    const containsTime = (x: number, y: number) => {
      if (!wrap.clientWidth) return true;
      const viewport = wrap.getBoundingClientRect();
      const left = mobile ? fixed.getBoundingClientRect().right : viewport.left + fixedWidth;
      return x >= left && x <= viewport.right && y >= heading.getBoundingClientRect().bottom && y <= viewport.bottom;
    };
    const axis = heading.createDiv({ cls: "tasktime-week-shared-axis" });
    for (const minute of horizontalTicks(from, to, pxPerMin, !!o.hours?.hideOutsideHours, o.clockFormat)) {
      const label = axis.createSpan({ text: axisLabel(minute, o.clockFormat) });
      if (minute === to) label.classList.add("is-last");
      else label.style.left = `${(minute - from) * pxPerMin}px`;
    }
    const targets = new Map<string, { scroll: HTMLElement; track: HTMLElement }>();
    for (const day of o.days) {
      const row = wrap.createDiv({ cls: "tasktime-week-row" + weekendClass(day) });
      row.createEl("button", { attr: { "aria-label": "Show tasks for " + day, "aria-pressed": String(o.taskDay === day) }, cls: `tasktime-week-horizontal-label${day === o.todayKey ? " is-today" : ""}`, text: `${weekdayName(day)} ${moment(parseKey(day)).format("D MMM")}` }).onclick = () => o.onOpenDay(day);
      if (!o.hideAllDay) {
        const allDay = row.createDiv({ cls: "tasktime-week-horizontal-allday" });
        o.renderAllDay?.(allDay, day, compact ? "count" : undefined);
      }
      const scroll = drawTimeline(row, {
        gridInterval: o.gridInterval,
        pixelsPerMinute: pxPerMin, hideTimeLabels: true, pastDay: day < o.todayKey,
        quickAdd: o.quickAdd,
        trackActivity,
        showBlockTags: o.showBlockTags, blockLabelMode: o.blockLabelMode, blockTaskStatus: o.blockTaskStatus,
        showBlockEventDiamond: o.showBlockEventDiamond, softenCompletedBlocks: o.softenCompletedBlocks,
        strikeCompletedTitles: o.strikeCompletedTitles,
        activityColors: o.activityColors,
        priorityTags: o.priorityTags,
        onMenu: o.onMenu ? (point, task) => o.onMenu!(point, day, task) : undefined,
        onToAllDay: o.onToAllDay ? (id, to) => o.onToAllDay!(day, id, to) : undefined,
        onAllDayDrop: o.onAllDayDrop ? (from, id, span) => o.onAllDayDrop!(from, id, day, span) : undefined,
        hours: o.hours, zoom, selection: o.selection?.date === day ? o.selection : undefined,
        dayDrag: {
          date: day, containsTime,
          targetAt: (x, y, activity, grab, copy, touchTarget) => {
            if (!containsTime(x, y)) return null;
            for (const [date, target] of targets) {
              const rect = target.scroll.getBoundingClientRect();
              if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
              const plan = o.plans[date] ?? [];
              const minute = from + (x - target.track.getBoundingClientRect().left) / pxPerMin - grab;
              if (touchTarget) {
                const result = touchTarget(minute, plan, date === day ? activity.id : undefined, date);
                return { date, track: target.track, start: result.span.start, error: result.error };
              }
              const start = copy ? snap(minute) : nearestFreeStart(hourBoundedPlan(plan, o.hours), snap(minute), activity.duration, date === day ? activity.id : undefined);
              if (copy && (start === null || start < from || start + activity.duration > to || findOverlap(plan, start, activity.duration))) return null;
              return start === null ? null : { date, track: target.track, start };
            }
            return null;
          },
          onMove: (id, target, start, duration) => o.onMove(day, id, target, start, duration),
        },
        plan: o.plans[day] ?? [], clockFormat: o.clockFormat, nowMin: day === o.todayKey ? o.nowMin : null,
        onBusy: busy => o.onBusy(busy),
        onOpen: (a) => o.onOpen(day, a), onNew: (start, duration) => o.onNew(day, start, duration),
        onCopy: (id, start, target) => o.onCopy?.(day, id, target ?? day, start),
        onMove: (id, start, duration) => o.onMove(day, id, day, start, duration),
        onLink: o.onLink ? (target, newLeaf) => o.onLink!(day, target, newLeaf) : undefined,
      });
      const track = scroll.querySelector<HTMLElement>(".tasktime-tl-track")!;
      targets.set(day, { scroll, track });
    }
    return;
  }
  const fmt = o.clockFormat;
  const precise = zoom >= 1.5 || from % 60 !== 0 || to % 60 !== 0;
  const gutterWidth = o.blockSize || precise ? (fmt === "12h" ? "63px" : "42px") : fmt === "12h" ? "44px" : "34px";
  const wrap = root.createDiv({ cls: "tasktime-week" });
  root.classList.add("tasktime-has-week");

  if (o.showDayHeaders ?? (o.days.length > 1)) {
    const head = wrap.createDiv({ cls: "tasktime-week-head" });
    weekCorner(head, "tasktime-week-gutter", o.weekTasks).style.flexBasis = gutterWidth;
    for (const day of o.days) {
      const isToday = day === o.todayKey;
      const cell = head.createEl("button", { attr: { type: "button", "aria-label": "Show tasks for " + day, "aria-pressed": String(o.taskDay === day) }, cls: `tasktime-week-day${isToday ? " is-today" : ""}${weekendClass(day)}` });
      cell.createSpan({ cls: "tasktime-week-dow", text: weekdayName(day) });
      const date = cell.createSpan({ cls: "tasktime-week-date", text: moment(parseKey(day)).format("D") });
      date.createSpan({ cls: "tasktime-week-month", text: " " + moment(parseKey(day)).format("MMM") });
      cell.title = "Show tasks for " + day;
      cell.onclick = () => o.onOpenDay(day);
    }
  }

  if (o.renderAllDay) {
    const band = wrap.createDiv({ cls: "tasktime-week-all-day-band" });
    const shaped = o.blockSize && (o.blockShape === "circle" || o.blockShape === "square");
    const compact = o.days.length > 1 && (shaped || (wrap.clientWidth > 0 &&
      (wrap.clientWidth - parseFloat(gutterWidth) - 16) / o.days.length < 180));
    if (compact) band.addClass("is-compact-all-day");
    const gutter = band.createDiv({ cls: "tasktime-week-gutter", text: compact ? "All-day" : "" });
    gutter.style.flexBasis = gutterWidth;
    for (const day of o.days) {
      const cell = band.createDiv({ cls: "tasktime-week-all-day-cell" + weekendClass(day) });
      o.renderAllDay(cell, day, compact ? "count" : undefined);
    }
    if (compact && o.expandedAllDay && o.days.includes(o.expandedAllDay)) {
      const drawer = wrap.createDiv({ cls: "tasktime-all-day-drawer" });
      o.renderAllDay(drawer, o.expandedAllDay, "drawer");
    }
  }

  if (o.showDayHeaders === false && o.blockSize && !o.minimalBlocks) {
    const minutes = wrap.createDiv({ cls: "tasktime-block-minutes", attr: { "aria-hidden": "true" } });
    minutes.style.paddingInlineStart = gutterWidth;
    for (let offset = 0; offset < 60; offset += o.blockSize) {
      minutes.createSpan({ text: ":" + String((from + offset) % 60).padStart(2, "0") });
    }
  }
  const body = wrap.createDiv({ cls: "tasktime-week-body" });
  body.setAttribute("data-period", o.showDayHeaders === false ? "day" : "week");
  if (o.blockSize) {
    drawBlockGrid(wrap, body, o, o.blockSize, gutterWidth, weekendClass, trackActivity);
    alignWeekColumns(wrap, body);
    return;
  }
  hourPx = fittedVerticalScale(to - from, body.clientHeight, zoom, !!o.hours?.hideOutsideHours, WEEK_HOUR_PX / 60) * 60;
  body.setAttribute("data-hour-px", String(hourPx));
  const gutter = body.createDiv({ cls: "tasktime-week-hours" });
  gutter.style.flexBasis = gutterWidth;
  const tickStep = zoom >= 3 ? 15 : zoom >= 1.5 ? 30 : 60;
  const height = (to - from) / 60 * hourPx;
  gutter.style.height = `${height}px`;
  let previous = -Infinity;
  for (const minute of clockTicks(from, to, tickStep)) {
    const top = (minute - from) / 60 * hourPx;
    if (o.hours?.hideOutsideHours && minute !== from && (height - top < 22 || top - previous < (previous === 0 ? 22 : 14))) continue;
    const label = gutter.createDiv({ cls: minute === from ? "tasktime-week-hour is-first" : "tasktime-week-hour", text: axisLabel(minute, fmt) });
    if (minute % 60 && minute !== from) label.classList.add("is-subhour");
    label.style.top = `${top}px`;
    previous = top;
  }
  if (o.hours?.hideOutsideHours) gutter.createDiv({ cls: "tasktime-week-hour is-last", text: axisLabel(to, fmt) });

  const cols = body.createDiv({ cls: "tasktime-week-cols" });
  cols.style.height = `${height}px`;
  const colEls: HTMLElement[] = [];

  const minuteAt = (clientY: number) => {
    const rect = cols.getBoundingClientRect();
    return from + ((clientY - rect.top) / hourPx) * 60;
  };
  const dayAt = (clientX: number) => {
    const rect = cols.getBoundingClientRect();
    const width = rect.width / o.days.length;
    const i = Math.max(0, Math.min(o.days.length - 1, Math.floor((clientX - rect.left) / width)));
    return o.days[i];
  };
  const placeBlock = (block: HTMLElement, day: string, start: number, duration: number) => {
    const col = colEls[o.days.indexOf(day)];
    if (col && block.parentElement !== col) col.appendChild(block);
    block.style.top = `${((start - from) / 60) * hourPx}px`;
    block.style.height = `${Math.max((duration / 60) * hourPx, 12)}px`;
  };
  const titleFor = (a: Activity, start: number, duration: number) =>
    `${a.plainBullet ? "Event · " : ""}${readableTitle(a.name)}\n${formatClock(start, fmt)}–${formatClock(start + duration, fmt)}`;
  // Top and bottom strips resize; the middle moves. Computed from the live
  // rectangle because dragged blocks change height with their duration.
  const edgeModeAt = (block: HTMLElement, clientY: number): "move" | "top" | "bottom" => {
    const rect = block.getBoundingClientRect();
    const relY = clientY - rect.top;
    const edge = Math.min(Math.max(3, rect.height / 4), mobileUI(block.ownerDocument) ? 14 : 8);
    return relY <= edge ? "top" : relY >= rect.height - edge ? "bottom" : "move";
  };

  for (const day of o.days) {
    const plan = o.plans[day] ?? [];
    const interactionPlan = hourBoundedPlan(plan, o.hours);
    const isToday = day === o.todayKey;
    const col = cols.createDiv({ cls: `tasktime-week-col${isToday ? " is-today" : ""}${weekendClass(day)}` });
    col.style.height = `${height}px`;
    colEls.push(col);
    let dropPreview: HTMLElement | undefined;
    if (o.hours?.hideOutsideHours) col.classList.add("tasktime-clip");
    bindAllDayTimeTarget(col, interactionPlan, (point) => minuteAt(point.clientY),
      o.onAllDayDrop ? (from, id, span) => o.onAllDayDrop!(from, id, day, span) : undefined, day, (span) => {
        if (!span) { if (dropPreview) dropPreview.classList.toggle("tasktime-display-none", true); return; }
        dropPreview ??= col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical tasktime-drop-preview" });
        dropPreview.classList.toggle("tasktime-display-none", false); dropPreview.classList.add("tasktime-display-block");
        dropPreview.style.top = `${(span.start - from) / 60 * hourPx}px`;
        dropPreview.style.height = `${span.duration / 60 * hourPx}px`;
        dropPreview.textContent = `${formatClock(span.start, fmt)}–${formatClock(span.start + span.duration, fmt)}`;
      });




    for (const span of outsideHours(o.hours)) {
      const shade = col.createDiv({ cls: "tasktime-hours-shade tasktime-hours-vertical", attr: { "aria-hidden": "true" } });
      shade.style.top = `${(span.start - from) / 60 * hourPx}px`;
      shade.style.height = `${span.duration / 60 * hourPx}px`;
    }

    const interval = o.gridInterval ?? DEFAULT_GRID_INTERVAL;
    for (let minute = Math.ceil(from / interval) * interval; minute <= to; minute += interval) {
      const line = col.createDiv({ cls: `tasktime-week-line${minute % 60 === 0 ? " is-major" : minute % 30 === 0 ? " is-half-hour" : ""}`, attr: { "aria-hidden": "true" } });
      line.style.top = `${(minute - from) / 60 * hourPx}px`;
    }

    const minute = isToday && o.showDayHeaders === false ? o.nowMin : null;
    const current = (a: Activity) => minute !== null && a.start <= minute && minute < a.start + a.duration;
    if (isToday && o.nowMin !== null && o.nowMin >= from && o.nowMin < to) {
      const now = col.createDiv({ cls: "tasktime-week-now" });
      if (plan.some(current)) now.addClass("is-occupied");
      now.style.top = `${((o.nowMin - from) / 60) * hourPx}px`;
    }

    if (o.selection?.date === day) {
      const selection = col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical",
        text: `New task · ${formatClock(o.selection.start, fmt)}–${formatClock(o.selection.start + o.selection.duration, fmt)}` });
      selection.style.top = `${(o.selection.start - from) / 60 * hourPx}px`;
      selection.style.height = `${o.selection.duration / 60 * hourPx}px`;
    }
    const lanes = calendarLanes(plan, from, to);
    for (const a of plan) {
      if (a.start >= to || a.start + a.duration <= from) continue;
      const block = col.createDiv({ cls: "tasktime-week-block" });
      block.setAttribute("data-tt-slot", day + "/" + a.start);
      if (current(a)) block.addClass("is-current");
      applyLane(block, lanes.get(a));
      applyActivityTint(block, trackActivity?.(block, a));
      block.style.top = `${((a.start - from) / 60) * hourPx}px`;
      block.style.height = `${Math.max((a.duration / 60) * hourPx, 12)}px`;
      block.classList.add("tasktime-task-background");
      block.classList.add("tasktime-task-foreground");
      block.classList.toggle("is-done", !!a.done && !a.plainBullet && o.softenCompletedBlocks !== false);
      block.classList.toggle("is-past", taskIsPast(a, day < o.todayKey, day === o.todayKey ? o.nowMin : null));
      bindEntryKeys(block, () => o.onOpen(day, a));
      block.setAttribute("aria-label", titleFor(a, a.start, a.duration));
      bindTaskTooltip(block, a, formatClock(a.start, fmt) + "–" + formatClock(a.start + a.duration, fmt)
        + " · " + formatDuration(a.duration), o.priorityTags, o.activityColors, o.onLink ? (target, newLeaf) => o.onLink!(day, target, newLeaf) : undefined);
      if (a.plainBullet) block.classList.add("is-event");
      // CSS uses the actual rendered size, including changes during zoom and resize.
      calendarTitle(block.createDiv({ cls: "tasktime-week-block-name" }),
        a, o,
        o.onLink ? (target, newLeaf) => o.onLink!(day, target, newLeaf) : undefined);
      if (o.blockLabelMode !== "none" && o.blockLabelMode !== "icon") block.createDiv({ cls: "tasktime-week-block-time",
        text: formatClock(a.start, fmt) + "–" + formatClock(a.start + a.duration, fmt) });

      if (a.children?.length) block.classList.add("has-children");
      // The card handles pointer and keyboard input. The grip is a visual cue,
      // not another tab stop or an independent action.
      block.createSpan({ cls: "tasktime-block-grip", attr: { "aria-hidden": "true" } });
      drawChildItems(block, a.children,
        o.onChildDone ? (line, done) => o.onChildDone!(day, a.id, line, done) : undefined,
        o.onLink ? (target, newLeaf) => o.onLink!(day, target, newLeaf) : undefined, o.childDisclosure?.(day, a.id));

      markRepeat(block, a);
      const gesture = bindTimelineTask(block, point => o.onMenu?.(point, day, a));
      const moveSurface = (e: PointerEvent) => {
        const target = e.target as Element | null;
        if (target?.closest?.(".tasktime-block-grip")) return true;
        if (!target?.closest?.(".tasktime-week-block-name, .tasktime-week-block-time")) return false;
        // Leave the outer seams for resizing, even on a short activity.
        const rect = block.getBoundingClientRect();
        return rect.height >= 36 && e.clientY > rect.top + 4 && e.clientY < rect.bottom - 4;
      };
      block.addEventListener("pointermove", (e: PointerEvent) => {
        if (block.classList.contains("is-dragging")) return;
        const moving = e.altKey || moveSurface(e) || edgeModeAt(block, e.clientY) === "move";
        block.classList.toggle("tasktime-cursor-move", moving);
        block.classList.toggle("tasktime-cursor-resize", !moving);
      });
      block.addEventListener("pointerleave", () => {
        if (!block.classList.contains("is-dragging")) block.classList.remove("tasktime-cursor-move", "tasktime-cursor-resize");
      });

      block.addEventListener("pointerdown", e => beginGesture(e));
      const beginGesture = (e: PointerEvent, edge?: "top" | "bottom") => {
        if (!gesture.begin(e)) return;
        e.preventDefault();
        e.stopPropagation();

        const rect = block.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        const copying = !!e.altKey;
        const mobile = e.pointerType === "touch" && mobileUI(block.ownerDocument);
        const contact = mobile ? touchEdge(e, block, false, a.start >= from, a.start + a.duration <= to) : undefined;
        const mode = edge ?? (copying || moveSurface(e) ? "move"
          : contact ? (contact === "start" ? "top" : contact === "end" ? "bottom" : "move")
          : edgeModeAt(block, e.clientY));
        const project = gripProjection(e, block, false, mode === "bottom");
        const grab = (relY / hourPx) * 60;
        const downX = e.clientX;
        const downY = e.clientY;
        const orig: Span = { start: a.start, duration: a.duration };
        const bounds = neighbours(interactionPlan, a.id);
        const snapTouch = touchSnap(mode === "top" ? "left" : mode === "bottom" ? "right" : "move", orig, from, to, hourPx >= 90 ? 5 : 10);
        const downMinute = minuteAt(e.clientY);
        let origin: HTMLElement | undefined;
        const doc = block.ownerDocument;
        const allDay = timedAllDayHover(doc, !copying && mode === "move" && o.onToAllDay ? (to) => o.onToAllDay!(day, a.id, to) : undefined);
        const pointerId = e.pointerId;
        const touch = e.pointerType === "touch";
        if (touch) o.onBusy(true);
        let cur: Span = { ...orig };
        let target = day;
        let ghost: HTMLElement | undefined;
        let copyStart: number | undefined;
        let valid = true;
        let tip: HTMLElement | undefined;
        let moved = false;

        // Keep events flowing if the pointer leaves the block; the document
        // listeners below are the fallback when reparenting drops capture.
        try { block.setPointerCapture(pointerId); } catch { /* not fatal */ }

        // Listen on the document, not the block: the block is reparented into
        // the hovered day column while dragging, which can drop pointer capture
        // and stop the drag after one column. Document listeners keep tracking
        // across all seven days.
        const onPointerMove = (ev: PointerEvent) => {
          if (ev.pointerId !== pointerId) return;
          if (!moved && hold?.waiting(ev)) return;
          if (!moved) {
            if (Math.abs(ev.clientX - downX) < 3 && Math.abs(ev.clientY - downY) < 3) return;
            moved = true;
            if (!touch) o.onBusy(true);
            if (mobile) origin = touchOrigin(block);
            block.classList.add("is-dragging");
          }

          pan.update(ev);
          if (allDay.update(ev)) {
            block.classList.remove("is-invalid-drop");
            hold?.hide(); tip?.remove(); tip = undefined; return;
          }
          const viewport = body.getBoundingClientRect();
          const area = cols.getBoundingClientRect();
          const pos = project?.(ev) ?? ev;
          valid = !body.clientHeight || (pos.clientY >= viewport.top && pos.clientY <= viewport.bottom &&
            pos.clientX >= area.left && pos.clientX <= area.right);
          if (!valid) { unavailable(ev, "Outside the calendar"); return; }
          block.classList.remove("is-invalid-drop");
          const minute = minuteAt(ev.clientY);
          if (copying) {
            target = dayAt(ev.clientX);
            const start = snap(minute - grab);
            const r = cols.getBoundingClientRect();
            const invalid = ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom ||
              start < from || start + orig.duration > to || findOverlap(o.plans[target] ?? [], start, orig.duration);
            copyStart = invalid ? undefined : start;
            cur = { start, duration: orig.duration };
            ghost ??= col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical" });
            ghost.classList.toggle("tasktime-display-none", !!invalid);
            if (!invalid) placeBlock(ghost, target, start, orig.duration);
          } else if (mobile) {
            const next = mode === "move" ? dayAt(ev.clientX) : day;
            const anchor = mode === "bottom" ? orig.start + orig.duration : orig.start;
            const result = snapTouch(anchor + minute - downMinute, o.plans[next] ?? [], next === day ? a.id : undefined, next);
            if (result.error) {
              if (result.error === "Time occupied") placeBlock(block, next, result.span.start, result.span.duration);
              unavailable(ev, result.error);
              return;
            }
            target = next;
            cur = result.span;
          } else if (mode === "move") {
            const next = dayAt(ev.clientX);
            const start = nearestFreeStart(
              hourBoundedPlan(o.plans[next] ?? [], o.hours),
              snap(minute - grab),
              orig.duration,
              next === day ? a.id : undefined,
            );
            if (start === null) { unavailable(ev, "No free time on " + next); return; }
            target = next;
            cur = { start, duration: orig.duration };
          } else {
            target = day;
            const anchor = mode === "top" ? orig.start : orig.start + orig.duration;
            cur = applyDrag(mode === "top" ? "left" : "right", orig, snap(minute) - anchor, bounds);
          }

          if (hold) { tip?.remove(); tip = undefined; hold.show(ev, cur, target); }
          else if (doc.body) {
            tip ??= doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
            tip.classList.toggle("is-invalid-preview", copying && copyStart === undefined);
            tip.textContent = copying && copyStart === undefined ? "Copy · Unavailable"
              : [copying ? "Copy" : mode === "move" ? "Move" : "Resize", target,
                formatClock(cur.start, fmt) + "–" + formatClock(cur.start + cur.duration, fmt), formatDuration(cur.duration)].join(" · ");
            tip.style.left = Math.max(4, Math.min(ev.clientX + 10, (doc.defaultView?.innerWidth ?? 0) - tip.offsetWidth - 6)) + "px";
            tip.style.top = Math.max(4, ev.clientY - tip.offsetHeight - (touch ? 65 : 12)) + "px";
          }
          if (copying) return;
          placeBlock(block, target, cur.start, cur.duration);
          block.setAttribute("aria-label", titleFor(a, cur.start, cur.duration));
          const time = block.querySelector<HTMLElement>(".tasktime-week-block-time");
          if (time) time.textContent = `${formatClock(cur.start, fmt)}–${formatClock(cur.start + cur.duration, fmt)}`;
        };

        const pan = edgeScroll(body, onPointerMove, false, mode === "move" ? "both" : "y", project);
        const unavailable = (ev: PointerEvent, reason: string) => {
          valid = false;
          copyStart = undefined;
          ghost?.classList.add("tasktime-display-none");
          block.classList.add("is-invalid-drop");
          hold?.hide();
          if (!doc.body) return;
          tip ??= doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
          tip.classList.add("is-invalid-preview");
          tip.textContent = reason;
          positionTouchPreview(tip, ev);
        };
        const finish = (commit: boolean, held = false) => {
          pan.stop();
          block.classList.remove("is-invalid-drop");
          origin?.remove();
          if (hold?.finish(commit)) held = true;
          untrack();
          ghost?.remove();
          tip?.remove();
          doc.removeEventListener("pointermove", onPointerMove, true);
          doc.removeEventListener("pointerup", onUp, true);
          doc.removeEventListener("pointercancel", onCancel, true);
          doc.removeEventListener("keydown", onKey, true);
          doc.defaultView?.removeEventListener("blur", onCancel);
          block.classList.remove("is-dragging");
          if (!moved) {
            if (touch) o.onBusy(false);
            if (commit && !held) o.onOpen(day, a);
            return;
          }
          const converted = allDay.finish(commit);
          o.onBusy(false);
          if (copying) {
            if (commit && copyStart !== undefined) o.onCopy?.(day, a.id, target, copyStart);
            return;
          }
          const unchanged = target === day && cur.start === orig.start && cur.duration === orig.duration;
          if (converted || !commit || !valid || unchanged) {
            placeBlock(block, day, orig.start, orig.duration);
            block.setAttribute("aria-label", titleFor(a, orig.start, orig.duration));
            const time = block.querySelector<HTMLElement>(".tasktime-week-block-time");
            if (time) time.textContent = `${formatClock(orig.start, fmt)}–${formatClock(orig.start + orig.duration, fmt)}`;
            return;
          }
          o.onMove(day, a.id, target, cur.start, cur.duration);
        };
        const onUp = (ev: PointerEvent) => {
          if (ev.pointerId !== pointerId) return;
          if (touch || moved) onPointerMove(ev);
          finish(true, gesture.held(e, ev));
        };
        const onCancel = (ev: Event) => {
          if ("pointerId" in ev && ev.pointerId !== pointerId) return;
          finish(false);
        };

        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); finish(false); } };
        const hold = armTimedTouch(block, e, mode === "move" ? "Move" : mode === "top" ? "Resize start" : "Resize end", orig, fmt, () => finish(false), block, a.name,
          () => selectTouch([block], orig.start >= from ? barGrip(block, false, false, ev => beginGesture(ev, "top")) : undefined,
              orig.start + orig.duration <= to ? barGrip(block, false, true, ev => beginGesture(ev, "bottom")) : undefined));
        const untrack = trackTaskDrag(col, () => finish(false));
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener("pointermove", onPointerMove, true);
        doc.addEventListener("pointerup", onUp, true);
        doc.addEventListener("pointercancel", onCancel, true);
        doc.defaultView?.addEventListener("blur", onCancel);
      };
    }

    let draft: HTMLElement | undefined;
    const suppressClick = bindRangeSelection(col, {
      scrollAxis: "y",
      quickAdd: o.quickAdd,
      clockFormat: fmt, plan: interactionPlan, ignore: ".tasktime-week-block", onBusy: busy => o.onBusy(busy),
      minuteAt: event => from + (event.clientY - col.getBoundingClientRect().top) * 60 / hourPx,
      onNew: (start, duration) => o.onNew(day, start, duration),
      preview(span) {
        if (!span) { draft?.remove(); draft = undefined; return; }
        draft ??= col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical" });
        draft.style.top = `${(span.start - from) * hourPx / 60}px`;
        draft.style.height = `${span.duration * hourPx / 60}px`;
        draft.textContent = `${formatClock(span.start, fmt)}–${formatClock(span.start + span.duration, fmt)} · ${formatDuration(span.duration)}`;
      },
    });
    col.onclick = (e: MouseEvent) => {
      if (suppressClick() || (e.target as HTMLElement).closest(".tasktime-week-block")) return;
      const rect = col.getBoundingClientRect();
      const minute = from + ((e.clientY - rect.top) / hourPx) * 60;
      const slot = freeSlotAt(interactionPlan, minute);
      if (slot) o.onNew(day, slot.start, slot.duration);
    };
  }
  alignWeekColumns(wrap, body);
}

// Non-overlay scrollbars consume space inside the time body only.
function alignWeekColumns(wrap: HTMLElement, body: HTMLElement) {
  const scrollbar = body.offsetWidth - body.clientWidth;
  if (scrollbar > 0) wrap.style.setProperty("--tt-scrollbar", scrollbar + "px");
}
