import { readableTitle } from "../task-links";
import type { ActivityDisplay } from "../../core/types";
import { bindEntryKeys } from "../task-actions";
import { applyLane, calendarLanes } from "./lanes";
import type { Activity, ActivityColor, GridInterval, TaskPriority } from "../../core/types";
import { applyActivityTint, tintActivity } from "../activity-tint";
import { mobileUI } from "../mobile";
import { edgeScroll } from "./edge-scroll";
import { barGrip, gripProjection, selectTouch, touchEdge, touchOrigin } from "./touch-selection";
import { touchSnap } from "./touch-snap";
import { armTimedTouch, positionTouchPreview } from "./touch-hold";
import { bindRangeSelection } from "./range-selection";
import { axisLabel, horizontalTicks } from "./axis";
import { DEFAULT_GRID_INTERVAL } from "../../core/config";
import { trackTaskDrag } from "./drag-lifecycle";
import { fittedHorizontalScale } from "./fit";
import { markRepeat, bindTaskTooltip, taskIsPast } from "../task-tooltip";
import { calendarTitle } from "../activity-display";
import { bindTimelineTask } from "./timed-touch";
import type { TaskMenuPoint } from "../task-actions";
import { bindAllDayTimeTarget, timedAllDayHover } from "./all-day-drag";
import type { Span as AllDaySpan } from "../../domain/plan";
import { outsideHours, visibleHours, hourBoundedPlan } from "../../domain/hours";
import type { DayHours } from "../../domain/hours";
import type { OpenTaskLink } from "../task-links";
import {
  DragMode, applyDrag, snap, findOverlap, formatClock, formatDuration, freeSlotAt, moveTarget, neighbours,
} from "../../domain/plan";

export const PX_PER_MIN = 1; // TaskTime draws the day 1440px wide

export interface TimelineDayTarget {
  error?: string;
  date: string;
  track: HTMLElement;
  start: number;
}
export interface TimelineOptions extends Partial<ActivityDisplay> {
  date?: string;
  pixelsPerMinute?: number;
  hideTimeLabels?: boolean;
  pastDay?: boolean;
  gridInterval?: GridInterval;
  trackActivity?: import("./activity-legend").TrackActivity;
  activityColors?: ActivityColor[];
  priorityTags?: Record<TaskPriority, string>;
  onMenu?(point: TaskMenuPoint, task: Activity): void;
  onToAllDay?(id: string, to: string): Promise<boolean>;
  onAllDayDrop?(from: string, id: string, span: AllDaySpan): Promise<boolean>;
  hours?: DayHours;
  zoom?: number;
  quickAdd?: boolean;
  selection?: { start: number; duration: number };
  dayDrag?: {
    date: string;
    containsTime?: (x: number, y: number) => boolean;
    targetAt(x: number, y: number, activity: Activity, grab: number, copy?: boolean, touchTarget?: ReturnType<typeof touchSnap>): TimelineDayTarget | null;
    onMove(id: string, date: string, start: number, duration: number): void;
  };
  onLink?: OpenTaskLink;
  plan: Activity[]; // sorted by start
  clockFormat: "24h" | "12h";
  nowMin: number | null;
  onOpen(a: Activity): void;
  onNew(start: number, duration: number): void;
  onCopy?(id: string, start: number, target?: string): void;
  onMove(id: string, start: number, duration: number): void;
  onBusy(busy: boolean): void;
}

function handleWidth(duration: number): number {
  if (duration <= 10) return 2;
  if (duration < 50) return 5;
  if (duration < 100) return 10;
  return 20;
}

export function drawTimeline(parent: HTMLElement, o: TimelineOptions): HTMLElement {
  const { from, to } = visibleHours(o.hours);
  const interactionPlan = hourBoundedPlan(o.plan, o.hours);
  const scroll = parent.createDiv({ cls: "tasktime-tl-scroll" });
  if (!o.hideTimeLabels) {
    // Smooth discrete mouse-wheel steps only. Keep native trackpad deltas and modified zoom.
    scroll.addEventListener("wheel", event => {
      if (event.ctrlKey || event.metaKey || !event.shiftKey || event.deltaX || !event.deltaY ||
          scroll.scrollWidth <= scroll.clientWidth || scroll.ownerDocument.defaultView?.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const step = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroll.clientWidth : 1;
      if (event.deltaMode === 0 && Math.abs(event.deltaY) < 80) return;
      event.preventDefault();
      scroll.scrollBy({ left: event.deltaY * step, behavior: "smooth" });
    }, { passive: false });
  }
  const pxPerMin = o.pixelsPerMinute ?? fittedHorizontalScale(to - from, scroll.clientWidth || parent.clientWidth, o.zoom, PX_PER_MIN, mobileUI(scroll.ownerDocument));
  const place = (el: HTMLElement, start: number, duration: number) => {
    el.style.left = `${(start - from) * pxPerMin}px`; el.style.width = `${duration * pxPerMin}px`;
  };
  const fmt = o.clockFormat;
  const range = (start: number, duration: number) =>
    `${formatClock(start, fmt)}–${formatClock(start + duration, fmt)} · ${formatDuration(duration)}`;

  const tl = scroll.createDiv({ cls: "tasktime-tl" });
  tl.style.width = `${(to - from) * pxPerMin}px`;
  const track = tl.createDiv({ cls: "tasktime-tl-track" });



  for (const span of outsideHours(o.hours)) {
    const shade = track.createDiv({ cls: "tasktime-hours-shade tasktime-hours-horizontal", attr: { "aria-hidden": "true" } });
    place(shade, span.start, span.duration);
  }

  const interval = o.gridInterval ?? DEFAULT_GRID_INTERVAL;
  for (let minute = Math.ceil(from / interval) * interval; minute < to; minute += interval) {
    const line = track.createDiv({ cls: `tasktime-tl-grid-line${minute % 60 === 0 ? " is-major" : minute % 30 === 0 ? " is-half-hour" : ""}`, attr: { "aria-hidden": "true" } });
    line.style.left = `${(minute - from) * pxPerMin}px`;
  }
  if (!o.hideTimeLabels) {
    for (const minute of horizontalTicks(from, to, pxPerMin, !!o.hours?.hideOutsideHours, fmt)) {
      const tick = track.createDiv({ cls: minute === to ? "tasktime-tl-tick is-last" : "tasktime-tl-tick" });
      if (minute !== to) tick.style.left = `${(minute - from) * pxPerMin}px`;
      tick.createSpan({ text: axisLabel(minute, fmt) });
    }
  }

  if (o.nowMin !== null && o.nowMin >= from && o.nowMin < to) {
    const now = track.createDiv({ cls: "tasktime-tl-now" });
    now.style.left = `${(o.nowMin - from) * pxPerMin}px`;
  }

  if (o.selection) {
    const selection = track.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal",
      text: `New task · ${formatClock(o.selection.start, fmt)}–${formatClock(o.selection.start + o.selection.duration, fmt)}` });
    place(selection, o.selection.start, o.selection.duration);
    selection.setAttribute("aria-label", selection.textContent ?? "Selected time");
  }
  const tip = track.createDiv({ cls: "tasktime-tip" });
  const ghost = track.createDiv({ cls: "tasktime-ghost" });

  const minuteAt = (e: { clientX: number; clientY: number }) => from + (e.clientX - track.getBoundingClientRect().left) / pxPerMin;

  let dropPreview: HTMLElement | undefined;
  bindAllDayTimeTarget(track, interactionPlan, minuteAt, o.onAllDayDrop ? (...args) => o.onAllDayDrop!(...args) : undefined, "", (span) => {
    if (!span) { if (dropPreview) dropPreview.classList.toggle("tasktime-display-none", true); return; }
    dropPreview ??= track.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal tasktime-drop-preview" });
    dropPreview.classList.toggle("tasktime-display-none", false); dropPreview.classList.add("tasktime-display-flex");
    place(dropPreview, span.start, span.duration);
    dropPreview.textContent = range(span.start, span.duration);
  }, o.dayDrag?.date ?? o.date);

  if (o.hours?.hideOutsideHours) {
    // Clip hidden hours horizontally, leaving room for ticks and drag tooltips above the track.
    tl.classList.add("tasktime-clip"); tl.classList.add("tasktime-axis-padding"); tl.classList.add("tasktime-axis-offset");
  }

  // ---- activity bars ----
  const lanes = calendarLanes(o.plan, from, to);
  for (const a of o.plan) {
    if (a.start >= to || a.start + a.duration <= from) continue;
    const bar = track.createDiv({ cls: "tasktime-bar" });
    if (o.trackActivity) applyActivityTint(bar, o.trackActivity(bar, a));
    else tintActivity(bar, a.name, o.activityColors);
    applyLane(bar, lanes.get(a));
    if (a.duration * pxPerMin < 56) bar.classList.add("is-compact");
    bar.dataset.id = a.id;
    const day = o.dayDrag?.date ?? o.date;
    if (day) bar.setAttribute("data-tt-slot", day + "/" + a.start);
    place(bar, a.start, a.duration);
    bar.classList.add("tasktime-task-background");
    bar.classList.add("tasktime-task-foreground");
    bar.classList.toggle("is-done", !!a.done && !a.plainBullet && o.softenCompletedBlocks !== false);
    if (!a.plainBullet) bar.setAttribute("aria-label", (a.done ? "Completed task" : "Task") + " · " + readableTitle(a.name) + " · " + range(a.start, a.duration));
    if (a.plainBullet) {
      bar.classList.add("is-event");
      bar.setAttribute("aria-label", `Event · ${readableTitle(a.name)} · ${range(a.start, a.duration)}`);
    }
    bindEntryKeys(bar, () => o.onOpen(a));
    calendarTitle(bar.createSpan({ cls: "tasktime-bar-name" }), a, o, o.onLink);
    if (o.blockLabelMode !== "icon" && o.blockLabelMode !== "none") {
      bar.createSpan({ cls: "tt-bar-time", text: formatClock(a.start, fmt) + "–" + formatClock(a.start + a.duration, fmt) });
    }
    bindTaskTooltip(bar, a, range(a.start, a.duration), o.priorityTags, o.activityColors, o.onLink);
    bar.classList.toggle("is-past", taskIsPast(a, !!o.pastDay, o.nowMin));


    markRepeat(bar, a);
    const gesture = bindTimelineTask(bar, point => o.onMenu?.(point, a));
    const hw = mobileUI(track.ownerDocument) ? Math.min(16, a.duration * pxPerMin * 0.28) : handleWidth(a.duration);
    for (const side of ["l", "r"] as const) {
      const h = bar.createDiv({ cls: `tasktime-bar-h ${side}` });
      h.style.width = `${hw}px`;
    }

    bar.addEventListener("pointerdown", e => beginGesture(e));
    const beginGesture = (e: PointerEvent, edge?: DragMode) => {
      if (!gesture.begin(e)) return;
      e.preventDefault();
      e.stopPropagation();

      const target = e.target as HTMLElement;
      const copying = !!e.altKey;
      let copyPreview: HTMLElement | undefined;
      const mobile = e.pointerType === "touch" && mobileUI(bar.ownerDocument);
      const contact = mobile ? touchEdge(e, bar, true, a.start >= from, a.start + a.duration <= to) : undefined;
      const mode: DragMode = edge ?? (copying ? "move"
        : contact ? (contact === "start" ? "left" : contact === "end" ? "right" : "move")
        : target.classList.contains("l") ? "left" : target.classList.contains("r") ? "right" : "move");
      const orig = { start: a.start, duration: a.duration };
      const bounds = neighbours(interactionPlan, a.id);
      const project = gripProjection(e, bar, true, mode === "right");
      const initialMinute = minuteAt(e);
      const snapTouch = touchSnap(mode, orig, from, to, pxPerMin >= 1.5 ? 5 : 10);
      let origin: HTMLElement | undefined;
      const startX = e.clientX;
      const startY = e.clientY;
      const grab = minuteAt(e) - orig.start;
      const doc = bar.ownerDocument;
      const allDay = timedAllDayHover(doc, !copying && mode === "move" && o.onToAllDay ? (to) => o.onToAllDay!(a.id, to) : undefined);
      const pointerId = e.pointerId;
      const touch = e.pointerType === "touch";
      if (touch) o.onBusy(true);
      let cur = { ...orig };
      let targetDay = o.dayDrag?.date;
      let valid = true;
      let moved = false;
      let finished = false;
      let highlighted: HTMLElement | null = null;
      const highlight = (next: HTMLElement | null) => {
        if (highlighted === next) return;
        highlighted?.removeClass("is-drop-target");
        highlighted = next;
        highlighted?.addClass("is-drop-target");
      };
      try { bar.setPointerCapture(pointerId); } catch { /* document listeners remain active */ }

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (!moved && hold?.waiting(ev)) return;
        if (!moved && Math.abs(ev.clientX - startX) < 3
          && ((!o.dayDrag && !o.onToAllDay) || mode !== "move" || Math.abs(ev.clientY - startY) < 3)) return;
        if (!moved) { moved = true; if (!touch) o.onBusy(true); if (mobile) origin = touchOrigin(bar); bar.addClass("is-dragging"); }
        pan.update(ev);
        if (allDay.update(ev)) {
          invalidTip?.remove(); invalidTip = undefined;
          bar.classList.remove("is-invalid-drop");
          hold?.hide();
          tip.classList.toggle("tasktime-display-none", true);
          return;
        }
        const dMin = minuteAt(ev) - initialMinute;
        const viewport = scroll.getBoundingClientRect();
        const pos = project?.(ev) ?? ev;
        if (!o.dayDrag && scroll.clientHeight && (pos.clientX < viewport.left || pos.clientX > viewport.right ||
          pos.clientY < viewport.top || pos.clientY > viewport.bottom)) {
          unavailable(ev); return;
        }
        if (mobile && o.dayDrag && mode !== "move") {
          const inside = o.dayDrag.containsTime;
          if (inside && (!inside(pos.clientX, pos.clientY) ||
              (project && inside(e.clientX, pos.clientY) && !inside(ev.clientX, pos.clientY)))) {
            unavailable(ev, "Outside the time grid"); return;
          }
          if (pos.clientY < viewport.top || pos.clientY > viewport.bottom) {
            unavailable(ev, "Resize on the original day"); return;
          }
        }
        valid = true;
        if (copying) {
          const destination = o.dayDrag?.targetAt(ev.clientX, ev.clientY, a, grab, true);
          const start = destination?.start ?? snap(minuteAt(ev) - grab);
          const rect = track.getBoundingClientRect();
          valid = o.dayDrag ? !!destination : ev.clientX >= rect.left && ev.clientX <= rect.right &&
            ev.clientY >= rect.top && ev.clientY <= rect.bottom && start >= from && start + orig.duration <= to &&
            !findOverlap(o.plan, start, orig.duration);
          targetDay = destination?.date;
          cur = { start, duration: orig.duration };
          const host = destination?.track ?? track;
          copyPreview ??= host.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal" });
          if (copyPreview.parentElement !== host) host.appendChild(copyPreview);
          copyPreview.classList.toggle("tasktime-display-none", !valid);
          if (valid) place(copyPreview, start, orig.duration);
          if (tip.parentElement !== host) host.appendChild(tip);
        } else if (mode === "move" && o.dayDrag) {
          const destination = o.dayDrag.targetAt(ev.clientX, ev.clientY, a, grab, false, mobile ? snapTouch : undefined);
          if (destination?.error) {
            if (destination.error === "Time occupied") {
              if (bar.parentElement !== destination.track) destination.track.appendChild(bar);
              place(bar, destination.start, orig.duration);
            }
            unavailable(ev, destination.error);
            return;
          }
          valid = destination !== null;
          bar.classList.toggle("is-invalid-drop", !valid);
          if (!destination) { unavailable(ev); return; }
          targetDay = destination.date;
          cur = { start: destination.start, duration: orig.duration };
          if (bar.parentElement !== destination.track) destination.track.appendChild(bar);
          if (tip.parentElement !== destination.track) destination.track.appendChild(tip);
          highlight(destination.track);
        } else if (mobile) {
          const anchor = mode === "right" ? orig.start + orig.duration : orig.start;
          const result = snapTouch(anchor + dMin, o.plan, a.id);
          if (result.error) {
            if (result.error === "Time occupied") place(bar, result.span.start, result.span.duration);
            unavailable(ev, result.error);
            return;
          }
          cur = result.span;
        } else {
          cur = mode === "move"
            ? { start: moveTarget(interactionPlan, a.id, orig, dMin), duration: orig.duration }
            : applyDrag(mode, orig, dMin, bounds);
        }
        if (!valid) { unavailable(ev); return; }
        invalidTip?.remove(); invalidTip = undefined;
        bar.classList.remove("is-invalid-drop");
        if (!copying) place(bar, cur.start, cur.duration);
        tip.setText(`${copying ? "Copy" : mode === "move" ? "Move" : "Resize"} · ${targetDay && mode === "move" ? targetDay + " · " : ""}${range(cur.start, cur.duration)}`);
        if (hold) hold.show(ev, cur, targetDay);
        else { tip.classList.toggle("tasktime-display-none", false); tip.classList.add("tasktime-display-block"); }
        tip.style.left = `${(cur.start - from) * pxPerMin}px`;
      };

      const pan = edgeScroll(scroll, onMove, false, mode === "move" && o.dayDrag ? "both" : "x", project);
      let invalidTip: HTMLElement | undefined;
      const unavailable = (event: PointerEvent, reason?: string) => {
        valid = false;
        hold?.hide();
        highlight(null);
        bar.classList.add("is-invalid-drop");
        tip.classList.toggle("tasktime-display-none", true);
        copyPreview?.classList.add("tasktime-display-none");
        if (!doc.body) return;
        invalidTip ??= doc.body.createDiv({ cls: "tasktime-all-day-drag-preview is-invalid-preview" });
        invalidTip.textContent = reason ?? (copying ? "Copy unavailable · Choose free time" : "Outside the calendar");
        positionTouchPreview(invalidTip, event);
      };
      const finish = (commit: boolean, held = false) => {
        pan.stop();
        invalidTip?.remove();
        if (finished) return;
        finished = true;
        origin?.remove();
        if (hold?.finish(commit)) held = true;
        untrack();
        doc.removeEventListener("pointermove", onMove, true);
        doc.removeEventListener("pointerup", onUp, true);
        doc.removeEventListener("pointercancel", onCancel, true);
        doc.removeEventListener("keydown", onKey, true);
        doc.defaultView?.removeEventListener("blur", onBlur);
        try { bar.releasePointerCapture(pointerId); } catch { /* capture can be lost on reparent */ }
        tip.classList.toggle("tasktime-display-none", true);
        highlight(null);
        bar.removeClass("is-dragging", "is-invalid-drop");
        // Restore before async note confirmation: only a successful save moves the task.
        copyPreview?.remove();
        track.appendChild(bar); track.appendChild(tip);
        place(bar, orig.start, orig.duration);
        if (!moved) {
          if (touch) o.onBusy(false);
          if (commit && !held) o.onOpen(a);
          return;
        }
        const converted = allDay.finish(commit);
        o.onBusy(false);
        if (converted) return;
        if (!commit || !valid) return;
        if (copying) { o.onCopy?.(a.id, cur.start, targetDay); return; }
        if (targetDay === o.dayDrag?.date && cur.start === orig.start && cur.duration === orig.duration) return;
        if (mode === "move" && o.dayDrag && targetDay !== undefined) {
          o.dayDrag.onMove(a.id, targetDay, cur.start, cur.duration);
        } else o.onMove(a.id, cur.start, cur.duration);
      };
      const onUp = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (touch || moved) onMove(ev); // Validate the actual release point, including outside rows.
        finish(true, gesture.held(e, ev));
      };
      const onCancel = (ev: PointerEvent) => { if (ev.pointerId === pointerId) finish(false); };
      const onBlur = () => finish(false);
      const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") { ev.preventDefault(); finish(false); } };
      // Reparenting across rows can release pointer capture. Document listeners
      // keep the gesture alive and ignore other fingers/pointers.
      const hold = armTimedTouch(bar, e, mode === "move" ? "Move" : mode === "left" ? "Resize start" : "Resize end", orig, fmt, () => finish(false), bar, a.name,
        () => selectTouch([bar], orig.start >= from ? barGrip(bar, true, false, ev => beginGesture(ev, "left")) : undefined,
            orig.start + orig.duration <= to ? barGrip(bar, true, true, ev => beginGesture(ev, "right")) : undefined));
      const untrack = trackTaskDrag(track, () => finish(false));
      doc.addEventListener("pointermove", onMove, true);
      doc.addEventListener("pointerup", onUp, true);
      doc.addEventListener("pointercancel", onCancel, true);
      doc.addEventListener("keydown", onKey, true);
      doc.defaultView?.addEventListener("blur", onBlur);
    };
  }

  let draft: HTMLElement | undefined;
  const suppressClick = bindRangeSelection(track, {
    scrollAxis: "x",
    quickAdd: o.quickAdd,
    clockFormat: fmt, plan: interactionPlan, ignore: ".tasktime-bar", minuteAt, onBusy: busy => o.onBusy(busy), onNew: (start, duration) => o.onNew(start, duration),
    preview(span) {
      ghost.classList.toggle("tasktime-display-none", true);
      if (!span) { draft?.remove(); draft = undefined; return; }
      draft ??= track.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal" });
      place(draft, span.start, span.duration);
      draft.textContent = range(span.start, span.duration);
    },
  });
  // ---- hover helpers and clicks on empty space ----
  track.addEventListener("pointermove", (e: PointerEvent) => {
    const minute = minuteAt(e);

    if (draft || e.pointerType !== "mouse" || (e.target as HTMLElement).closest(".tasktime-bar")) {
      ghost.classList.toggle("tasktime-display-none", true);
      return;
    }
    const slot = freeSlotAt(interactionPlan, minute);
    if (!slot) { ghost.classList.toggle("tasktime-display-none", true); return; }
    place(ghost, slot.start, slot.duration);
    ghost.setText(slot.duration * pxPerMin >= 70 ? `+ ${formatClock(slot.start, fmt)}` : "+");
    ghost.classList.toggle("tasktime-display-none", false); ghost.classList.add("tasktime-display-flex");
  });

  track.addEventListener("pointerleave", () => {
    ghost.classList.toggle("tasktime-display-none", true);
  });

  track.addEventListener("click", (e: MouseEvent) => {
    const minute = minuteAt(e);

    if (suppressClick() || (e.target as HTMLElement).closest(".tasktime-bar")) return;
    const slot = freeSlotAt(interactionPlan, minute);
    if (slot) o.onNew(slot.start, slot.duration);
  });

  return scroll;
}
