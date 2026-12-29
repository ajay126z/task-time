import { edgeScroll, type ScrollAxis } from "./edge-scroll";
import type { Activity } from "../../core/types";
import { freeGapAt, selectedSpan, type Span } from "../../domain/plan";
import { trackTaskDrag } from "./drag-lifecycle";

import { mobileUI } from "../mobile";
import { HOLD_MS, registerTimeTouch, touchPreview } from "./touch-hold";
export { HOLD_MS, registerTimeTouch, selectingTime } from "./touch-hold";

interface RangeOptions {
  plan: Activity[];
  clockFormat?: "12h" | "24h";
  host?: Element;
  scrollAxis?: ScrollAxis;
  canCommit?(event: PointerEvent): boolean;
  quickAdd?: boolean;
  previewAction?: string;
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
  if (mobileUI(host.ownerDocument)) surface.addEventListener("contextmenu", event => {
    if (!options.ignore || !(event.target as Element).closest(options.ignore)) event.preventDefault();
  });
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
    const action = options.quickAdd ? "Quick add" : options.previewAction;
    const tip = action || (touch && mobileUI(doc)) ? touchPreview(doc, action ?? "New", options.clockFormat ?? "24h") : undefined;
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
      const initial = resolve(gap, anchor, anchor);
      options.preview(initial);
      tip?.show(down, initial);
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
      pan.update(event);
      previous = options.minuteAt(event, previous);
      const next = resolve(gap, anchor, previous);
      tip?.show(event, next);
      if (span?.start === next.start && span.duration === next.duration) return;
      span = next;
      options.preview(span);
    };
    const pan = edgeScroll(host, move, false, options.scrollAxis);
    const finish = (commit: boolean) => {
      if (finished) return;
      finished = true;
      pan.stop();
      if (timer !== undefined) window.clearTimeout(timer);
      if (host.hasPointerCapture?.(id)) host.releasePointerCapture(id);
      untrack();
      releaseTouch?.();
      tip?.hide();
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
      // Direct saves require release over the starting date's surface, even with pointer capture.
      if (span && options.quickAdd && !host.contains(doc.elementFromPoint(event.clientX, event.clientY))) {
        cancel();
        return;
      }
      finish(!span || !options.canCommit || options.canCommit(event));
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
