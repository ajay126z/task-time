import { selectedTouch } from "./touch-selection";
import { mobileUI } from "../mobile";
import { formatClock, formatDuration, parseKey, type Span } from "../../domain/plan";

export const HOLD_MS = 350;
const touches = new WeakMap<Document, { id: number; ready(): boolean; cancel(): void }>();

/** Share the hold threshold and swipe handoff across empty and occupied blocks. */
export function registerTimeTouch(doc: Document, id: number, ready: () => boolean, cancel: () => void) {
  const touch = { id, ready, cancel };
  touches.set(doc, touch);
  // Overlay grips can start outside the zoom surface. A second contact must
  // cancel that resize just as it cancels a drag started inside the grid.
  const interrupt = (event: PointerEvent) => {
    if (event.pointerType === "touch" && event.pointerId !== id) cancel();
  };
  doc.addEventListener("pointerdown", interrupt, { capture: true });
  return () => {
    doc.removeEventListener("pointerdown", interrupt, { capture: true });
    if (touches.get(doc) === touch) touches.delete(doc);
  };
}

/** The zoom listener runs first. A swipe before the hold threshold remains a pan. */
export function selectingTime(doc: Document, event: PointerEvent) {
  const touch = touches.get(doc);
  if (!touch || touch.id !== event.pointerId) return false;
  if (touch.ready()) return true;
  touch.cancel();
  return false;
}

/** Position the preview above a finger, or below it near the top edge. */
export function positionTouchPreview(el: HTMLElement, event: PointerEvent) {
  const win = el.ownerDocument.defaultView;
  const width = win?.visualViewport?.width ?? win?.innerWidth ?? 0;
  const height = win?.visualViewport?.height ?? win?.innerHeight ?? 0;
  const y = event.clientY - el.offsetHeight - 64;
  el.style.left = Math.max(6, Math.min(event.clientX - el.offsetWidth / 2, width - el.offsetWidth - 6)) + "px";
  el.style.top = Math.max(6, Math.min(y >= 6 ? y : event.clientY + 48, height - el.offsetHeight - 6)) + "px";
}

const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" });
export function touchDay(date?: string) {
  return date ? weekday.format(parseKey(date)) : "";
}

export function styleTouchPreview(tip: HTMLElement, source: Element, title: string) {
  tip.classList.add("tasktime-touch-detail");
  tip.setAttribute("data-task", title);
  const tint = source.ownerDocument.defaultView?.getComputedStyle?.(source).getPropertyValue("--tt-tint");
  if (tint) tip.style.setProperty("--tt-tint", tint);
}

export function touchPreview(doc: Document, action: string, fmt: "12h" | "24h", source?: Element, title?: string) {
  let tip: HTMLElement | undefined;
  return {
    show(event: PointerEvent, span: Span, date?: string, error?: string) {
      if (!tip) {
        tip = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview tasktime-touch-preview" });
        if (source && title) styleTouchPreview(tip, source, title);
      }
      tip.classList.toggle("is-invalid-preview", !!error);
      const label = error ?? [action, touchDay(date), formatClock(span.start, fmt) + "–" + formatClock(span.start + span.duration, fmt),
        formatDuration(span.duration)].filter(Boolean).join(" · ");
      if (tip.textContent !== label) tip.textContent = label;
      positionTouchPreview(tip, event);
    },
    hide() { tip?.remove(); tip = undefined; },
  };
}

/** A fast swipe hands off to zoom's pan handler. A deliberate hold owns the edit. */
export function armTimedTouch(host: Element, down: PointerEvent, action: string, span: Span,
  fmt: "12h" | "24h", cancel: () => void, source?: Element, title?: string,
  onSelect?: () => (() => void) | undefined) {
  const doc = host.ownerDocument;
  if (down.pointerType !== "touch" || !mobileUI(doc)) return;
  const preview = touchPreview(doc, action, fmt, source, title);
  let ready = false, travelled = false;
  let clear: (() => void) | undefined;
  const begin = () => {
    ready = true;
    if (!onSelect) host.classList.add("tasktime-touch-ready");
    preview.show(down, span);
    if (!direct) clear = onSelect?.();
  };
  const direct = selectedTouch(down);
  const timer = direct ? undefined : window.setTimeout(begin, HOLD_MS);
  if (direct) begin();
  const release = registerTimeTouch(doc, down.pointerId, () => ready, cancel);
  return {
    waiting(event: PointerEvent) {
      if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return true;
      clear?.();
      travelled = true;
      return !ready;
    },
    ...preview,
    select: () => ready && !direct && !travelled,
    finish(commit = false) {
      if (!commit) clear?.();
      if (timer !== undefined) window.clearTimeout(timer);
      release();
      preview.hide();
      host.classList.remove("tasktime-touch-ready");
      return travelled || (ready && direct !== "body");
    },
  };
}
