import type { Activity } from "../../core/types";
import { freeGapAt, selectedSpan, type Span } from "../../domain/plan";
import { trackTaskDrag } from "./drag-lifecycle";

export const HOLD_MS = 350;
const touches = new WeakMap<Document, { id: number; ready(): boolean; cancel(): void }>();

/** Share the hold threshold and swipe handoff across empty and occupied blocks. */
export function registerTimeTouch(doc: Document, id: number, ready: () => boolean, cancel: () => void) {
  const touch = { id, ready, cancel };
  touches.set(doc, touch);
  return () => { if (touches.get(doc) === touch) touches.delete(doc); };
}

/** The zoom listener runs first. A swipe before the hold threshold remains a pan. */
export function selectingTime(doc: Document, event: PointerEvent) {
  const touch = touches.get(doc);
  if (!touch || touch.id !== event.pointerId) return false;
  if (touch.ready()) return true;
  touch.cancel();
  return false;
}

interface RangeOptions {
  plan: Activity[];
  host?: Element;
  ignore?: string;
  resolve?: typeof selectedSpan;
  minuteAt(event: PointerEvent, previous?: number): number;
  preview(span?: Span): void;
  onBusy(busy: boolean): void;
  onNew(start: number, duration: number): void;
}

/** Leave ordinary taps to the existing click handler. A drag owns just its starting date. */
export function bindRangeSelection(surface: HTMLElement | SVGPathElement, options: RangeOptions) {
  const host = options.host ?? surface;
  let suppress = false;
  surface.addEventListener("pointerdown", (down: PointerEvent) => {
    if (down.defaultPrevented || down.button !== 0 || down.ctrlKey || down.isPrimary === false) return;
    suppress = false;
    if (options.ignore && (down.target as Element).closest(options.ignore)) return;
    const anchor = options.minuteAt(down);
    const gap = freeGapAt(options.plan, anchor);
    if (!gap) return;
    const resolve = options.resolve ?? selectedSpan;
    const doc = host.ownerDocument;
    const touch = down.pointerType === "touch";
    const id = down.pointerId;
    let previous = anchor;
    let span: Span | undefined;
    let held = false;
    let finished = false;
    const capture = () => {
      try { host.setPointerCapture(id); } catch { /* document listeners still track the gesture */ }
    };
    const timer = touch ? window.setTimeout(() => {
      capture();
      held = true;
      options.onBusy(true);
      options.preview(resolve(gap, anchor, anchor));
    }, HOLD_MS) : undefined;

    const move = (event: PointerEvent) => {
      if (event.pointerId !== id) return;
      if (!span && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return;
      if (touch && !held) { cancel(); return; }
      event.preventDefault();
      if (!span && !held) {
        options.onBusy(true);
        capture();
      }
      previous = options.minuteAt(event, previous);
      const next = resolve(gap, anchor, previous);
      if (span?.start === next.start && span.duration === next.duration) return;
      span = next;
      options.preview(span);
    };
    const finish = (commit: boolean) => {
      if (finished) return;
      finished = true;
      if (timer !== undefined) window.clearTimeout(timer);
      if (host.hasPointerCapture?.(id)) host.releasePointerCapture(id);
      untrack();
      releaseTouch?.();
      doc.removeEventListener("pointermove", move, true);
      doc.removeEventListener("pointerup", up, true);
      doc.removeEventListener("pointercancel", interrupted, true);
      doc.removeEventListener("keydown", key, true);
      doc.defaultView?.removeEventListener("blur", cancel);
      suppress = !commit || !!span || held;
      if (span || held) {
        options.preview();
        options.onBusy(false);
      }
      if (commit && span) options.onNew(span.start, span.duration);
    };
    const cancel = () => finish(false);
    const up = (event: PointerEvent) => {
      if (event.pointerId !== id) return;
      if (span) move(event);
      finish(true);
    };
    const interrupted = (event: PointerEvent) => { if (event.pointerId === id) cancel(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); cancel(); } };
    const untrack = trackTaskDrag(host, cancel);
    const releaseTouch = touch ? registerTimeTouch(doc, id, () => held, cancel) : undefined;
    doc.addEventListener("pointermove", move, { capture: true, passive: false });
    doc.addEventListener("pointerup", up, true);
    doc.addEventListener("pointercancel", interrupted, true);
    doc.addEventListener("keydown", key, true);
    doc.defaultView?.addEventListener("blur", cancel);
  });
  return () => suppress;
}
