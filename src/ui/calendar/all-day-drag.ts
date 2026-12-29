import { edgeScroll } from "./edge-scroll";
export { scrollDragPane } from "./edge-scroll";
import { positionTouchPreview } from "./touch-hold";
import { findOverlap, formatDuration, freeSlotAt, snap, toTime } from "../../domain/plan";
import type { Activity } from "../../core/types";
import type { Span } from "../../domain/plan";
export interface AllDayDrag {
  date: string; id: string; name: string; preserveTime?: boolean;
  reschedule?: { duration: number; move(date: string, start: number): Promise<boolean> };
}
export interface AllDayDestination { date: string; label?: string; convertToAllDay?: boolean; preserveTime?: boolean; start?: number; duration?: number }
interface Zone {
  preview?(destination: AllDayDestination | null): void;
  resolve(point: { clientX: number; clientY: number }, task?: AllDayDrag): AllDayDestination | null;
  drop(task: AllDayDrag, destination: AllDayDestination): Promise<boolean>;
}
const zones = new WeakMap<Element, Zone>();
let active: { handle: HTMLElement; cancel(): void } | undefined;
export function cancelAllDayDrag(root: HTMLElement) {
  if (active && root.contains(active.handle)) active.cancel();
}
export function bindAllDayTarget(host: Element, resolve: Zone["resolve"], drop: Zone["drop"], preview?: Zone["preview"]) {
  zones.set(host, { resolve, drop, preview });
}
/** A scheduled panel item needs its entire duration, even on a single free tile. */
export function scheduledDestination(task: AllDayDrag, plan: Activity[], date: string, start: number, end = 1440): AllDayDestination | null {
  const duration = task.reschedule?.duration;
  if (!duration || start + duration > end || findOverlap(plan, start, duration, task.date === date ? task.id : undefined)) return null;
  return { date, start, duration, label: date + " · " + toTime(start) + " · " + formatDuration(duration) };
}

export function bindAllDayTimeTarget(host: Element, plan: Activity[], minuteAt: (point: { clientX: number; clientY: number }) => number,
  drop: ((from: string, id: string, span: Span) => Promise<boolean>) | undefined, date = "", preview?: (span: Span | null) => void, scheduledDate = date) {
  if (!drop) return;
  bindAllDayTarget(host, (point, task) => {
    const minute = minuteAt(point);
    if (!Number.isFinite(minute) || minute < 0 || minute >= 1440) return null;
    if (task?.reschedule && scheduledDate) return scheduledDestination(task, plan, scheduledDate, snap(minute));
    const span = freeSlotAt(plan, minute);
    return span ? { date, ...span } : null;
  }, (task, destination) => drop(task.date, task.id, { start: destination.start!, duration: destination.duration! }), (destination) => preview?.(destination ? { start: destination.start!, duration: destination.duration! } : null));
}
/** Pointer dragging supports mouse, pen and touch; task data remains in memory only. */
export function bindAllDaySource(handle: HTMLElement, task: AllDayDrag, busy: (value: boolean) => void) {
  let dragged = false;
  handle.addEventListener("click", event => { if (dragged) { event.preventDefault(); event.stopPropagation(); dragged = false; } }, true);
  handle.addEventListener("pointerdown", (down: PointerEvent) => {
    if (down.button !== 0 || down.isPrimary === false) return;
    dragged = false;
    down.preventDefault(); down.stopPropagation(); active?.cancel();
    const doc = handle.ownerDocument;
    let previewZone: Zone | undefined;
    let dragging = false, ghost: HTMLElement | undefined, highlighted: Element | undefined;
    const find = (point: { clientX: number; clientY: number }) => {
      let node = doc.elementFromPoint(point.clientX, point.clientY);
      while (node) {
        const zone = zones.get(node);
        if (zone) {
          const destination = zone.resolve(point, task);
          // A time target rejecting an overlap must not fall through to an all-day parent.
          return destination && (!task.preserveTime || destination.preserveTime || destination.convertToAllDay || (task.reschedule && destination.start !== undefined && destination.date)) ? { node, zone, destination } : null;
        }
        node = node.parentElement;
      }
      return null;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== down.pointerId) return;
      if (!dragging && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 5) return;
      event.preventDefault(); event.stopPropagation();
      if (!dragging) {
        dragging = true; dragged = true; busy(true);
        ghost = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
      }
      pan.update(event);
      const target = find(event);
      if (previewZone !== target?.zone) previewZone?.preview?.(null);
      previewZone = target?.zone;
      previewZone?.preview?.(target!.destination);
      if (highlighted !== target?.node) {
        highlighted?.classList.remove("tasktime-all-day-drop-target");
        highlighted = target?.node;
        highlighted?.classList.add("tasktime-all-day-drop-target");
      }
      if (target) ghost!.classList.remove("is-invalid-preview");
      else ghost!.classList.add("is-invalid-preview");
      ghost!.textContent = target ? `${target.destination.label ?? `${target.destination.date} · ${task.preserveTime && target.destination.preserveTime ? "Keep time" : target.destination.start === undefined ? "All-day" : toTime(target.destination.start)}`} · ${task.name}` : task.preserveTime && !task.reschedule ? "Unavailable · Choose a day or all-day section" : "Unavailable · Choose a day or free time";
      if (event.pointerType === "touch") {
        if (!task.reschedule && target?.destination.duration) ghost!.textContent += " · " + formatDuration(target.destination.duration);
        positionTouchPreview(ghost!, event);
      } else {
        ghost!.style.left = `${event.clientX + 12}px`; ghost!.style.top = `${event.clientY + 12}px`;
      }
    };
    const pan = edgeScroll(handle, move, true);
    const cleanup = () => {
      pan.stop();
      previewZone?.preview?.(null); previewZone = undefined;
      doc.removeEventListener("pointerdown", secondTouch, true);
      doc.removeEventListener("pointermove", move, true);
      doc.removeEventListener("pointerup", up, true);
      doc.removeEventListener("pointercancel", cancel, true);
      doc.removeEventListener("keydown", key, true);
      doc.defaultView?.removeEventListener("blur", abort);
      highlighted?.classList.remove("tasktime-all-day-drop-target"); ghost?.remove();
      try { handle.releasePointerCapture(down.pointerId); } catch { /* optional capture */ }
      active = undefined;
    };
    const finish = async (event?: PointerEvent) => {
      const target = dragging && event ? find(event) : null;
      cleanup();
      try {
        if (task.reschedule && target?.destination.start !== undefined) {
          await task.reschedule.move(target.destination.date, target.destination.start);
        } else if (target) await target.zone.drop(task, target.destination);
      }
      catch (error) { console.error("TaskTime: all-day drop failed", error); }
      finally { if (dragging) busy(false); }
    };
    const up = (event: PointerEvent) => { if (event.pointerId === down.pointerId) void finish(event); };
    const cancel = (event: PointerEvent) => { if (event.pointerId === down.pointerId) void finish(); };
    const abort = () => { void finish(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); abort(); } };
    const secondTouch = (event: PointerEvent) => {
      if (event.pointerType === "touch" && event.pointerId !== down.pointerId) abort();
    };
    doc.addEventListener("pointerdown", secondTouch, true);
    active = { handle, cancel: abort };
    try { handle.setPointerCapture(down.pointerId); } catch { /* optional capture */ }
    doc.addEventListener("pointermove", move, { capture: true, passive: false });
    doc.addEventListener("pointerup", up, true); doc.addEventListener("pointercancel", cancel, true);
    doc.addEventListener("keydown", key, true); doc.defaultView?.addEventListener("blur", abort);
  });
}

/** Reuse all-day drop zones from existing calendar move gestures, never edge resizes. */
export function timedAllDayHover(doc: Document, drop?: (date: string) => Promise<boolean>, days?: readonly string[]) {
  let hovered: Element | undefined;
  let date: string | undefined;
  const clear = () => { hovered?.classList.remove("tasktime-all-day-drop-target"); hovered = undefined; date = undefined; };
  return {
    get destination() { return date; },
    update(point: { clientX: number; clientY: number }, hit?: Element | null): boolean {
      clear();
      if (!drop) return false;
      let node = hit === undefined ? doc.elementFromPoint?.(point.clientX, point.clientY) : hit;
      while (node) {
        const zone = zones.get(node);
        if (zone) {
          const target = zone.resolve(point);
          if (!target || target.start !== undefined || target.preserveTime || (days && !days.includes(target.date))) return false;
          hovered = node; date = target.date;
          hovered.classList.add("tasktime-all-day-drop-target");
          return true;
        }
        node = node.parentElement;
      }
      return false;
    },
    finish(commit: boolean): boolean {
      const target = date; clear();
      if (!commit || target === undefined || !drop) return false;
      void drop(target).catch((error) => console.error("TaskTime: conversion to all-day failed", error));
      return true;
    },
  };
}
