import { readableTitle } from "../task-links";
import { getIcon } from "obsidian";
import { activityColor } from "../../domain/activity-colors";
import { displayTaskName } from "../../domain/priority";
import { indicator, blockInitials } from "../activity-display";
import type { ActivityDisplay } from "../../core/types";
import type { Activity, ActivityColor, Slot, TaskPriority, TaskTimeData } from "../../core/types";
import { applyActivityTint, tintActivity } from "../activity-tint";
import { mobileUI } from "../mobile";
import { selectTouch } from "./touch-selection";
import { touchSnap } from "./touch-snap";
import { armTimedTouch } from "./touch-hold";
import { edgeScroll } from "./edge-scroll";
import { bindRangeSelection } from "./range-selection";
import { TOUCH_HOLD_MS } from "./timed-touch";
import { trackTaskDrag } from "./drag-lifecycle";
import { fittedClockSize } from "./fit";
import { markRepeat, bindTaskTooltip, taskIsPast } from "../task-tooltip";
import { bindTaskContext } from "../task-actions";
import type { TaskMenuPoint } from "../task-actions";
import { bindAllDayTimeTarget, timedAllDayHover } from "./all-day-drag";
import type { Span as AllDaySpan } from "../../domain/plan";
import { outsideHours, visibleHours, hourBoundedPlan } from "../../domain/hours";
import type { DayHours } from "../../domain/hours";
import type { DragMode, Span } from "../../domain/plan";
import {
  applyDrag, findOverlap, snap, fillEmptyTime, formatClock, formatDuration, freeSlotAt, moveTarget, neighbours,
  splitHalves,
} from "../../domain/plan";

// The AM/PM ring. It draws the same plan as the timeline and edits it the same
// way: click free space to add, click a segment to edit, drag to move and drag
// an edge to resize. Every commit goes through the plugin, so the ring, the
// timeline and the list stay in step.
//
// The two dials are halves of one day. A drag that crosses noon (or midnight)
// flips to the other dial and keeps going, so a block can be dragged or
// resized from 11:00 to 12:30 without dropping it first.

const NS = "http://www.w3.org/2000/svg";
const SIZE = 280;
const C = SIZE / 2;
const R_OUT = 128;
const R_IN = 104;
const INSET = 2.5; // rounded-corner inset, adapted from Cloock's doughnut borderRadius; see THIRD_PARTY_LICENSES.md
const HALF = 720; // minutes on one dial

const EDGE_MIN = 15; // grab within this many minutes of an edge to resize
const DRAG_MIN = 2;

export interface DialOptions extends Partial<ActivityDisplay> {
  date?: string;
  pastDay?: boolean;
  trackActivity?: import("./activity-legend").TrackActivity;
  activityColors?: ActivityColor[];
  priorityTags?: Record<TaskPriority, string>;
  onMenu?(point: TaskMenuPoint, task: Activity): void;
  onToAllDay?(id: string, to: string): Promise<boolean>;
  onAllDayDrop?(from: string, id: string, span: AllDaySpan): Promise<boolean>;
  hours?: DayHours;
  zoom?: number;
  available?: number;
  quickAdd?: boolean;
  selection?: Span;
  plan: Activity[]; // sorted by start
  clockFormat: "24h" | "12h";
  half: 0 | 1;
  ringHours?: 12 | 24;
  clockTickInterval?: TaskTimeData["clockTickInterval"];
  clockLabelInterval?: TaskTimeData["clockLabelInterval"];
  nowMin: number | null; // absolute minute, or null when not today
  onLink?: (target: string, newLeaf: boolean) => void;
  onOpen(a: Activity): void;
  onNew(start: number, duration: number): void;
  onCopy?(id: string, start: number): void;
  onMove(id: string, start: number, duration: number): void;
  onHalf(half: 0 | 1): void;
  onBusy(busy: boolean): void;
}

interface DragState {
  mobile?: boolean;
  copying: boolean;
  valid: boolean;
  id: string;
  mode: DragMode;
  orig: Span;
  bounds: { prevEnd: number; nextStart: number };
  cur: Span;
  downAbs: number; // pointer minute at pointerdown, absolute
  abs: number; // pointer minute as it moves, absolute
  lastLocal: number; // pointer angle on the dial, 0–720
  pointerId: number;
  moved: boolean;
}

function pt(r: number, min: number, cycle = HALF): [number, number] {
  const a = min / (cycle / (2 * Math.PI)) - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}

function band(start: number, len: number, cycle = HALF): string {
  const ro = R_OUT - INSET;
  const ri = R_IN + INSET;
  const d = (INSET / ((ro + ri) / 2)) * (cycle / (2 * Math.PI));
  const s = start + d;
  const e = start + Math.max(len - d, d + 0.5);
  const large = e - s > cycle / 2 ? 1 : 0;
  const [ox1, oy1] = pt(ro, s, cycle);
  const [ox2, oy2] = pt(ro, e, cycle);
  const [ix2, iy2] = pt(ri, e, cycle);
  const [ix1, iy1] = pt(ri, s, cycle);
  return `M${ox1} ${oy1}A${ro} ${ro} 0 ${large} 1 ${ox2} ${oy2}L${ix2} ${iy2}A${ri} ${ri} 0 ${large} 0 ${ix1} ${iy1}Z`;
}

function svg<K extends keyof SVGElementTagNameMap>(
  parent: Element, tag: K, attrs: Record<string, string | number> = {}
): SVGElementTagNameMap[K] {
  const el = parent.ownerDocument.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent.appendChild(el);
  return el;
}

/** Minutes (0–720) for a point in the dial's SVG coordinate space. */
export function dialMinute(x: number, y: number, cycle = HALF): number {
  const a = Math.atan2(y - C, x - C);
  const m = (a + Math.PI / 2) * (cycle / (2 * Math.PI));
  return ((m % cycle) + cycle) % cycle;
}

/** Shortest signed distance from one dial minute to another (±360). */
export function unwrapMinutes(from: number, to: number, cycle = HALF): number {
  let d = to - from;
  if (d > cycle / 2) d -= cycle;
  if (d < -cycle / 2) d += cycle;
  return d;
}

export interface PointerTrack {
  abs: number; // continuous absolute minute
  local: number; // last dial angle, 0–720
}

/**
 * Advance a continuous pointer track to the next dial angle. The dial is a
 * ring, so crossing the top wraps local minutes; unwrapping the shortest step
 * keeps `abs` moving continuously (e.g. 11:50 AM → 12:10 PM is +20).
 */
export function trackPointer(track: PointerTrack, local: number, cycle = HALF): PointerTrack {
  return { abs: track.abs + unwrapMinutes(track.local, local, cycle), local };
}

/** Which kind of drag a pointer at `at` starts: an edge resize or a move. */
export function edgeMode(at: number, left: number, right: number, threshold = EDGE_MIN): DragMode {
  const dLeft = Math.abs(unwrapMinutes(left, at));
  const dRight = Math.abs(unwrapMinutes(right, at));
  if (dLeft <= threshold && dLeft <= dRight) return "left";
  if (dRight <= threshold) return "right";
  return "move";
}

/**
 * Like `edgeMode`, but for a block that may cross the dial boundary: an edge
 * that lives on the other half is not grabbable here, so only visible edges
 * count. `base` is 0 for AM and 720 for PM.
 */
export function visibleEdgeMode(
  at: number, start: number, end: number, base: number, threshold = EDGE_MIN, cycle = HALF,
  visibleStart = base, visibleEnd = base + cycle,
): DragMode {
  const left = start - base;
  const right = end - base;
  const dLeft = start >= visibleStart && start <= visibleEnd ? Math.abs(unwrapMinutes(left, at, cycle)) : Infinity;
  const dRight = end >= visibleStart && end <= visibleEnd ? Math.abs(unwrapMinutes(right, at, cycle)) : Infinity;
  if (dLeft <= threshold && dLeft <= dRight) return "left";
  if (dRight <= threshold) return "right";
  return "move";
}

function dialCenter(el: SVGSVGElement, slots: Slot[], base: number, startBound: number, endBound: number, fmt: DialOptions["clockFormat"]) {
  const center = svg(el, "g", { class: "tasktime-dial-center", "text-anchor": "middle", "dominant-baseline": "central" });
  const caption = svg(center, "text", { x: C, y: C - 27, class: "tasktime-dial-caption" });
  const value = svg(center, "text", { x: C, y: C, class: "tasktime-dial-value" });
  const detail = svg(center, "text", { x: C, y: C + 27, class: "tasktime-dial-detail" });
  let tasks = 0, events = 0, planned = 0, covered = startBound;
  // Filled slots are ordered and rebased to the displayed ring. Count overlaps once.
  for (const task of slots) {
    if (task.empty) continue;
    const start = Math.max(base + task.start, startBound), end = Math.min(base + task.start + task.duration, endBound);
    if (end <= start) continue;
    if (task.plainBullet) events++; else tasks++;
    planned += Math.max(0, end - Math.max(start, covered));
    covered = Math.max(covered, end);
  }
  const summary = [
    tasks || !events ? `${tasks} ${tasks === 1 ? "task" : "tasks"}` : "",
    events ? `${events} ${events === 1 ? "event" : "events"}` : "",
  ].filter(Boolean).join(" · ");
  return (span?: Span, action?: string) => {
    caption.textContent = span ? action ?? "New task" : "Planned";
    value.textContent = span ? formatClock(span.start, fmt) : formatDuration(planned).replace("hr", "h");
    detail.textContent = span ? `to ${formatClock(span.start + span.duration, fmt)}` : summary;
  };
}

export function drawDial(parent: HTMLElement, o: DialOptions): void {
  const fmt = o.clockFormat;
  const fullDay = o.ringHours === 24;
  const { from, to } = visibleHours(o.hours);
  const interactionPlan = hourBoundedPlan(o.plan, o.hours);
  const cycle = fullDay ? 1440 : HALF;
  const viewport = o.zoom === undefined ? parent : parent.createDiv({ cls: "tasktime-dial-viewport" });
  const host = viewport.createDiv({ cls: "tasktime-dial" });
  if (o.zoom !== undefined) {
    if (o.available) viewport.style.maxHeight = o.available + "px";
    host.style.width = `${fittedClockSize(parent.clientWidth, parent.ownerDocument?.defaultView?.innerHeight ?? 0, o.zoom, o.available)}px`;
    host.classList.add("tasktime-centered");
  }
  if (fullDay) host.classList.add("is-24h");
  const el = svg(host, "svg", {
    viewBox: `0 0 ${SIZE} ${SIZE}`, role: "group", "aria-label": `${o.half ? "PM" : "AM"} dial`,
  });


  let half = o.half;
  let drag: DragState | null = null;
  let draft: Span | undefined;

  // A WebView can dispatch a plain MouseEvent after a touch, even to a
  // newly painted arc. Only an explicit secondary mouse press arms the menu.
  // Keyboard menus are handled separately by bindTaskContext.
  let mouseMenuTarget: EventTarget | null = null;
  let touchMenuAttempted = false;
  el.addEventListener("pointerdown", event => {
    mouseMenuTarget = event.pointerType === "mouse" && (event.button === 2 || event.ctrlKey) ? event.target : null;
  }, true);
  el.addEventListener("contextmenu", event => {
    const allow = mouseMenuTarget === event.target && mouseMenuTarget !== null && !drag
      && !("pointerType" in event && event.pointerType === "touch");
    mouseMenuTarget = null;
    if (allow) return;
    touchMenuAttempted = true;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  const minuteAt = (e: { clientX: number; clientY: number }): number => {
    const rect = el.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * SIZE;
    const y = ((e.clientY - rect.top) / rect.height) * SIZE;
    return dialMinute(x, y, cycle);
  };


  let dropPreview: SVGPathElement | undefined;
  let showCenter: (span?: Span, action?: string) => void;
  bindAllDayTimeTarget(el, interactionPlan, (point) => {
    const rect = el.getBoundingClientRect();
    const x = (point.clientX - rect.left) / rect.width * SIZE;
    const y = (point.clientY - rect.top) / rect.height * SIZE;
    const radius = Math.hypot(x - C, y - C);
    if (radius < R_IN || radius > R_OUT) return NaN;
    return minuteAt(point) + (fullDay ? 0 : half * HALF);
  }, o.onAllDayDrop ? (...args) => o.onAllDayDrop!(...args) : undefined, "", (span) => {
    showCenter(span ?? undefined, "Schedule");
    if (!span) { dropPreview?.remove(); dropPreview = undefined; return; }
    dropPreview ??= svg(el, "path", { class: "tasktime-selection-arc tasktime-drop-preview" });
    const base = fullDay ? 0 : half * HALF;
    const end = Math.min(base + cycle, span.start + span.duration);
    dropPreview.setAttribute("d", band(span.start - base, end - span.start, cycle));
    dropPreview.setAttribute("aria-label", `Drop at ${range(span.start, span.duration)}`);
  }, o.date);

  const range = (start: number, duration: number) =>
    `${formatClock(start, fmt)}–${formatClock(start + duration, fmt)} · ${formatDuration(duration)}`;

  /** The plan as it should look while a drag is in progress. */
  const previewPlan = (): Activity[] => {
    const active = drag;
    if (!active || active.copying) return o.plan;
    return o.plan
      .map((a) => (a.id === active.id ? { ...a, start: active.cur.start, duration: active.cur.duration } : a))
      .sort((a, b) => a.start - b.start);
  };

  const paint = () => {
    const base = fullDay ? 0 : half * HALF;
    const plan = previewPlan();
    const slots = fullDay ? fillEmptyTime(plan) : splitHalves(fillEmptyTime(plan))[half];

    while (el.firstChild) el.removeChild(el.firstChild);
    svg(el, "circle", { cx: C, cy: C, r: (R_OUT + R_IN) / 2, class: "tasktime-plate" });
    const startBound = Math.max(from, base), endBound = Math.min(to, base + cycle);
    showCenter = dialCenter(el, slots, base, startBound, endBound, fmt);
    const selection = o.selection && o.selection.start < endBound && o.selection.start + o.selection.duration > startBound ? o.selection : undefined;
    if (drag) {
      const action = drag.copying ? "Copy" : drag.mode === "move" ? "Move" : "Resize";
      showCenter(drag.cur, drag.valid ? action + " · " + formatDuration(drag.cur.duration) : "Unavailable");
    }
    else if (draft) showCenter(draft, formatDuration(draft.duration));
    else showCenter(selection);
    el.setAttribute("aria-label", fullDay ? "24-hour dial" : `${half ? "PM" : "AM"} dial`);

    for (const originalSlot of slots) {
      const start = Math.max(originalSlot.start, from - base);
      const end = Math.min(originalSlot.start + originalSlot.duration, to - base);
      if (end <= start) continue;
      const slot = { ...originalSlot, start, duration: end - start };
      const path = svg(el, "path", {
        d: band(slot.start, slot.duration, cycle),
        class: slot.empty ? "tasktime-seg is-empty" : "tasktime-seg",
        "stroke-width": INSET * 2,
        "stroke-linejoin": "round",
      });
      const abs = slot.start + base;
      if (!slot.empty && slot.duration >= 10) {
        const [x1, y1] = pt(R_IN, slot.start, cycle);
        const [x2, y2] = pt(R_OUT, slot.start, cycle);
        svg(el, "line", { x1, y1, x2, y2, class: "tasktime-dial-divider" });
      }
      path.setAttribute("role", "button");
      path.setAttribute("tabindex", "0");
      if (slot.empty) {
        path.setAttribute("aria-label", `Free ${range(abs, slot.duration)}. Add task`);
        let preview: SVGPathElement | undefined;
        const clear = () => {
          preview?.remove();
          preview = undefined;
          if (!drag && !dropPreview && !draft) showCenter(selection);
        };
        const suggest = (minute: number) => {
          if (drag || dropPreview || draft) return;
          const free = freeSlotAt(interactionPlan, minute);
          if (!free) { clear(); return; }
          preview ??= svg(el, "path", { class: "tasktime-dial-suggestion", "aria-hidden": "true" });
          const start = Math.max(base, free.start), end = Math.min(base + cycle, free.start + free.duration);
          preview.setAttribute("d", band(start - base, end - start, cycle));
          showCenter(free, o.quickAdd ? "Quick add" : undefined);
        };
        path.addEventListener("pointermove", e => suggest(minuteAt(e) + base));
        path.addEventListener("pointerleave", clear);
        path.addEventListener("focus", () => { if (path.matches(":focus-visible")) suggest(abs); });
        path.addEventListener("blur", clear);
        const create = (minute: number) => {
          const free = freeSlotAt(interactionPlan, minute);
          if (free) o.onNew(free.start, free.duration);
        };
        const suppressClick = bindRangeSelection(path, {
          quickAdd: o.quickAdd,
          host: el, clockFormat: fmt, plan: interactionPlan, onNew: (start, duration) => o.onNew(start, duration), onBusy: busy => o.onBusy(busy),
          minuteAt(event, previous) {
            const local = minuteAt(event);
            if (previous === undefined) return base + local;
            return trackPointer({ abs: previous, local: ((previous % cycle) + cycle) % cycle }, local, cycle).abs;
          },
          preview(span) {
            draft = span;
            if (!fullDay) {
              // Follow the moving edge across noon. On cancel restore the starting ring.
              const next = span && base === 0 && span.start + span.duration > HALF ? 1
                : span && base === HALF && span.start < HALF ? 0 : o.half;
              if (next !== half) { half = next; o.onHalf(half); }
            }
            paint();
          },
        });
        path.addEventListener("click", e => {
          if (!suppressClick()) create(e.detail === 0 ? abs : minuteAt(e) + base);
        });
        path.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); create(abs); }
        });
        continue;
      }

      const original = o.plan.find((a) => a.id === slot.id);
      if (!original) continue;
      if (o.date) path.setAttribute("data-tt-slot", o.date + "/" + original.start);
      const active = drag && !drag.copying && drag.id === slot.id ? drag : null;
      const shown = active ? active.cur : { start: original.start, duration: original.duration };
      const label = range(shown.start, shown.duration);

      path.setAttribute("aria-label", `${original.plainBullet ? "Event · " : ""}${readableTitle(original.name)} ${label}`);
      if (o.trackActivity) applyActivityTint(path, o.trackActivity(path, original));
      else tintActivity(path, original.name, o.activityColors);
      if (original.plainBullet) path.classList.toggle("is-event", true);
      if (o.blockLabelMode !== "none") {
        const mid = slot.start + slot.duration / 2;
        const radius = (R_IN + R_OUT) / 2;
        const length = 2 * Math.PI * radius * slot.duration / cycle;
        const status = indicator(original, o);
        const rule = o.activityColors && activityColor(original.name, o.activityColors);
        const icon = rule?.icon && o.blockLabelMode !== "text" && length >= 20 ? getIcon(rule.icon) : null;
        // Space symbols along the arc so they stay upright even near noon.
        const symbols = svg(el, "g", { class: "tt-clock-label", "aria-hidden": "true" });
        const pair = !!status && length >= 36;
        if (length >= 20 && (!status || pair)) {
          const [x, y] = pt(radius, mid + (pair ? 8 * cycle / (2 * Math.PI * radius) : 0), cycle);
          if (icon) {
            const box = svg(symbols, "svg", { x: x - 7, y: y - 7, width: 14, height: 14, class: "tt-clock-symbol", "aria-hidden": "true" });
            icon.setAttribute("width", "14");
            icon.setAttribute("height", "14");
            box.appendChild(icon);
          } else {
            const title = displayTaskName(original.name, o.priorityTags, original.plainBullet, o.activityColors, o.showBlockTags);
            svg(symbols, "text", { x, y, class: "tt-clock-symbol" + (original.done && o.strikeCompletedTitles ? " tt-strike" : ""), "aria-hidden": "true" }).textContent = blockInitials(title);
          }
        }
        if (status) {
          const [x, y] = pt(radius, mid - (pair ? 8 * cycle / (2 * Math.PI * radius) : 0), cycle);
          if (original.plainBullet) {
            const r = Math.min(4, length / 3);
            svg(symbols, "polygon", { points: `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`, class: "tasktime-dial-event" });
          } else svg(symbols, "text", { x, y, class: "tt-clock-symbol" }).textContent = status;
        }
      }
      bindTaskTooltip(path, original, label, o.priorityTags, o.activityColors, o.onLink);
      path.classList.toggle("is-past", taskIsPast(original, !!o.pastDay, o.nowMin));
      if (original.done) path.classList.toggle("is-done", o.softenCompletedBlocks !== false);
      else if (o.nowMin !== null && o.nowMin >= original.start && o.nowMin < original.start + original.duration) path.classList.add("is-current");
      if (active) path.classList.add("is-dragging");
      if (active && !active.valid) path.classList.add("is-invalid-drop");


      markRepeat(path, original);
      path.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); o.onOpen(original); }
      });
      if (o.onMenu) bindTaskContext(path, (point) => o.onMenu!(point, original));
      const grab = Math.max(2, Math.min(EDGE_MIN, original.duration / 4));

      path.addEventListener("pointermove", (e: PointerEvent) => {
        if (drag) return;
        const mode = e.altKey ? "move" : visibleEdgeMode(minuteAt(e), original.start, original.start + original.duration, base, grab, cycle);
        path.classList.toggle("tasktime-cursor-move", mode === "move");
        path.classList.toggle("tasktime-cursor-resize", !(mode === "move"));
      });
      path.addEventListener("pointerleave", () => {
        if (!drag) path.classList.remove("tasktime-cursor-move", "tasktime-cursor-resize");
      });

      // Suppress the native long-press callout without interfering with
      // pointer-based drag, resize and pinch handling.
      path.addEventListener("touchstart", event => {
        if (event.cancelable) event.preventDefault();
      }, { passive: false });
      path.addEventListener("pointerdown", e => beginGesture(e));
      const beginGesture = (e: PointerEvent, edge?: DragMode) => {
        if (drag || e.isPrimary === false) return;
        if (e.pointerType === "mouse" && (e.button !== 0 || e.ctrlKey)) return;
        e.preventDefault();
        e.stopPropagation();

        const touch = e.pointerType === "touch";
        touchMenuAttempted = false;
        const downLocal = minuteAt(e);
        const mobile = touch && mobileUI(el.ownerDocument);
        // The visible arc can be shorter than the task at noon or a day-hours boundary.
        const end = original.start + original.duration;
        const mode = edge ?? (e.altKey ? "move" : visibleEdgeMode(
          downLocal, original.start, end, base, mobile ? Math.min(grab, slot.duration * 0.28) : grab, cycle,
          mobile ? startBound : base, mobile ? endBound : base + cycle,
        ));
        const snapTouch = touchSnap(mode, original, from, to, 5);
        const startHalf = half;
        const state: DragState = {
          mobile,
          copying: !!e.altKey, valid: true,
          id: original.id,
          mode,
          orig: { start: original.start, duration: original.duration },
          bounds: neighbours(interactionPlan, original.id),
          cur: { start: original.start, duration: original.duration },
          downAbs: base + downLocal,
          abs: base + downLocal,
          lastLocal: downLocal,
          pointerId: e.pointerId,
          moved: false,
        };
        drag = state;
        if (touch) o.onBusy(true);

        const doc = el.ownerDocument;
        const allDay = timedAllDayHover(doc, !state.copying && mode === "move" && o.onToAllDay ? (to) => o.onToAllDay!(original.id, to) : undefined);
        const downX = e.clientX;
        const downY = e.clientY;
        // Capture on the stable <svg> so repainting the segments mid-drag
        // cannot cancel the pointer stream.
        try { el.setPointerCapture(state.pointerId); } catch { /* not fatal */ }

        const onPointerMove = (ev: PointerEvent) => {
          if (ev.pointerId !== state.pointerId || drag !== state) return;
          const firstMove = !state.moved;
          if (firstMove && hold?.waiting(ev)) return;
          if (!state.moved) {
            if (Math.abs(ev.clientX - downX) < DRAG_MIN && Math.abs(ev.clientY - downY) < DRAG_MIN) return;
            state.moved = true;
            if (!touch) o.onBusy(true);
          }

          pan.update(ev);
          if (allDay.update(ev)) { hold?.hide(); return; }

          // Follow the pointer angle continuously. Crossing the top of the
          // dial wraps local minutes; trackPointer keeps the absolute
          // position moving in the same direction (and across noon).
          const tracked = trackPointer({ abs: state.abs, local: state.lastLocal }, minuteAt(ev), cycle);
          state.abs = tracked.abs;
          state.lastLocal = tracked.local;
          const d = state.abs - state.downAbs;

          const previous = state.cur, wasValid = state.valid, oldHalf = half;
          if (state.copying) {
            const start = snap(state.orig.start + d);
            const r = el.getBoundingClientRect();
            const radius = Math.hypot(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2) * SIZE / r.width;
            state.valid = radius >= R_IN && radius <= R_OUT && start >= from && start + state.orig.duration <= to
              && !findOverlap(o.plan, start, state.orig.duration);
            state.cur = { start, duration: state.orig.duration };
          } else if (mobile) {
            const rect = el.getBoundingClientRect();
            const radius = Math.hypot(ev.clientX - rect.left - rect.width / 2, ev.clientY - rect.top - rect.height / 2) * SIZE / rect.width;
            const anchor = mode === "right" ? original.start + original.duration : original.start;
            const result = snapTouch(anchor + d, o.plan, original.id);
            const error = radius < R_IN - 28 || radius > R_OUT + 28 ? "Outside the clock" : result.error;
            state.valid = !error;
            if (error) {
              hold?.show(ev, state.cur, undefined, error);
              if (firstMove || wasValid) paint();
              return;
            }
            state.cur = result.span;
          } else state.cur = state.mode === "move"
            ? { start: moveTarget(interactionPlan, state.id, state.orig, d), duration: state.orig.duration }
            : applyDrag(state.mode, state.orig, d, state.bounds);

          hold?.show(ev, state.cur);
          // Show the half that owns the edge (or pointer) being dragged, so
          // resizing past noon flips AM to PM and keeps the edge visible. A
          // right edge exactly at noon is still the end of the AM block.
          const focus = state.mode === "move"
            ? state.abs
            : state.mode === "left" ? state.cur.start : state.cur.start + state.cur.duration;
          const next: 0 | 1 = state.mode === "right"
            ? (focus > HALF ? 1 : 0)
            : (focus >= HALF ? 1 : 0);
          if (!fullDay && next !== half) {
            half = next;
            o.onHalf(half);
          }

          // Keep pointer tracking continuous, but rebuild the SVG only for a new snapped preview.
          if (firstMove || oldHalf !== half || wasValid !== state.valid || previous.start !== state.cur.start ||
              previous.duration !== state.cur.duration) paint();
        };

        const pan = edgeScroll(viewport, onPointerMove);
        const finish = (commit: boolean, held = false) => {
          pan.stop();
          const selecting = commit && !drag?.moved && hold?.select();
          if (hold?.finish(commit)) held = true;
          untrack();
          doc.removeEventListener("pointermove", onPointerMove, true);
          doc.removeEventListener("pointerup", onUp, true);
          doc.removeEventListener("pointercancel", onCancel, true);
          doc.removeEventListener("keydown", onKey, true);
          doc.defaultView?.removeEventListener("blur", onCancel);
          const state = drag;
          if (!state) return;
          drag = null;

          if (!state.moved) {
            if (!selecting) paint();
            if (touch) o.onBusy(false);
            if (commit && !held) o.onOpen(original);
            return;
          }

          if (allDay.finish(commit)) { paint(); o.onBusy(false); return; }
          const changed = state.cur.start !== state.orig.start || state.cur.duration !== state.orig.duration;
          if (state.copying) {
            paint();
            o.onBusy(false);
            if (commit && changed && state.valid) o.onCopy?.(state.id, state.cur.start);
            return;
          }
          if (!commit || !changed || !state.valid) {
            if (half !== startHalf) { half = startHalf; o.onHalf(half); }
            paint();
            o.onBusy(false);
            return;
          }

          o.onMove(state.id, state.cur.start, state.cur.duration);
          o.onBusy(false);
        };
        const onUp = (ev: PointerEvent) => {
          if (ev.pointerId !== state.pointerId) return;
          if (touch || state.moved) onPointerMove(ev);
          finish(true, touch && (touchMenuAttempted || ev.timeStamp - e.timeStamp >= TOUCH_HOLD_MS));
        };
        const onCancel = (ev: Event) => {
          if ("pointerId" in ev && ev.pointerId !== state.pointerId) return;
          finish(false);
        };

        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); finish(false); } };
        const selectArc = () => {
          const rect = el.getBoundingClientRect();
          const grip = (minute: number, side: DragMode) => {
            if (minute < startBound || minute > endBound) return;
            const [x, y] = pt(side === "left" ? R_IN : R_OUT, minute - base, cycle);
            return { x: rect.left + x * rect.width / SIZE, y: rect.top + y * rect.height / SIZE,
              begin: (event: PointerEvent) => beginGesture(event, side) };
          };
          return selectTouch([path], grip(original.start, "left"), grip(original.start + original.duration, "right"));
        };
        const hold = armTimedTouch(el, e, mode === "move" ? "Move" : mode === "left" ? "Resize start" : "Resize end", state.orig, fmt, () => finish(false), path, original.name, selectArc);
        const untrack = trackTaskDrag(host, () => finish(false));
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener("pointermove", onPointerMove, true);
        doc.addEventListener("pointerup", onUp, true);
        doc.addEventListener("pointercancel", onCancel, true);
        doc.defaultView?.addEventListener("blur", onCancel);
      };
    }



    for (const span of outsideHours(o.hours, Math.max(base, from), Math.min(base + cycle, to))) {
      svg(el, "path", { d: band(span.start - base, span.duration, cycle), class: "tasktime-hours-arc", "aria-hidden": "true" });
    }

    if (drag?.mobile && drag.moved && !drag.copying) {
      const start = Math.max(startBound, drag.orig.start), end = Math.min(endBound, drag.orig.start + drag.orig.duration);
      if (end > start) svg(el, "path", { d: band(start - base, end - start, cycle),
        class: "tasktime-touch-arc-origin", "aria-hidden": "true" });
    }
    const highlighted = drag?.copying && drag.valid ? drag.cur : draft ?? o.selection;
    if (highlighted) {
      const start = Math.max(base, from, highlighted.start);
      const end = Math.min(base + cycle, to, highlighted.start + highlighted.duration);
      if (end > start) {
        const preview = svg(el, "path", { d: band(start - base, end - start, cycle), class: "tasktime-selection-arc", "aria-label": `New task ${range(highlighted.start, highlighted.duration)}` });
        svg(preview, "title").textContent = `New task · ${range(highlighted.start, highlighted.duration)}`;
      }
    }
    // Noon and midnight share a position with the start of the ring.
    const visibleMark = (offset: number) => {
      if (startBound >= endBound) return false;
      if (offset === 0 && endBound === base + cycle) return true;
      return base + offset >= startBound && base + offset <= endBound;
    };
    // Display intervals are independent of drag snapping and timeline divisions.
    const tickStep = o.clockTickInterval ?? 10;
    for (let minute = 0; minute < cycle; minute += tickStep) {
      if (!visibleMark(minute)) continue;
      const hour = minute % 60 === 0, halfHour = minute % 30 === 0;
      const length = hour ? (minute % 180 === 0 ? 10 : 8) : halfHour ? 5 : 2.5;
      const [x1, y1] = pt(R_IN - 1, minute, cycle);
      const [x2, y2] = pt(R_IN - 1 - length, minute, cycle);
      svg(el, "line", { x1, y1, x2, y2, class: `tasktime-dial-minute ${hour ? "is-hour" : halfHour ? "is-half-hour" : "is-minor"}` });
    }
    const labelStep = o.clockLabelInterval ?? 1;
    const hours = fullDay ? Array.from({ length: 24 }, (_, i) => i) : Array.from({ length: 12 }, (_, i) => i || 12);
    for (const h of hours) {
      if (!labelStep || h % labelStep !== 0) continue;
      if (!visibleMark((fullDay ? h : h % 12) * 60)) continue;
      const [x, y] = pt(R_IN - 22, fullDay ? h * 60 : (h % 12) * 60, cycle);
      const t = svg(el, "text", { x, y, class: h % 3 === 0 ? "tasktime-num is-major" : "tasktime-num is-minor", "text-anchor": "middle", "dominant-baseline": "central" });
      t.textContent = fullDay ? (fmt === "24h" ? String(h === 0 && from > 0 && to === 1440 ? 24 : h).padStart(2, "0") : `${h % 12 || 12}${h % 3 === 0 ? (h < 12 ? "a" : "p") : ""}`) : String(h);
    }

    if (o.nowMin !== null && o.nowMin >= from && o.nowMin < to && (fullDay || (o.nowMin >= HALF ? 1 : 0) === half)) {
      const [x1, y1] = pt(R_IN - 8, o.nowMin % cycle, cycle);
      const [x2, y2] = pt(R_OUT + 4, o.nowMin % cycle, cycle);
      svg(el, "line", { x1, y1, x2, y2, class: "tasktime-hand-halo" });
      svg(el, "line", { x1, y1, x2, y2, class: "tasktime-hand" });
      svg(el, "circle", { cx: x2, cy: y2, r: 5, class: "tasktime-pin" });
    }
  };

  paint();
}
