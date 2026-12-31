import { touchPan } from "./touch-pan";
import { selectingTime } from "./touch-hold";
import { mobileUI, periodSwipe } from "../mobile";
import type { App } from "obsidian";

export const MIN_ZOOM = 0.5;
export const DAY_DEFAULT_ZOOM = 0.5;
export const MAX_ZOOM = 4;
export function clampZoom(value: number): number {
  return Number.isFinite(value) ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value)) : 1;
}
type ZoomMode = "day" | "week";

// Retain existing desktop preferences. Mobile starts with its own defaults.
function zoomKey(mode: ZoomMode, mobile: boolean) {
  return mobile ? `tasktime:zoom:mobile:${mode}` : `tasktime:zoom:${mode}`;
}

// Each device can use its own scale without writing plugin settings during a pinch.
export function loadZoom(app: App | undefined, mode: ZoomMode, mobile = false): number {
  const fallback = mode === "day" ? DAY_DEFAULT_ZOOM : 1;
  try {
    const saved: unknown = app?.loadLocalStorage(zoomKey(mode, mobile));
    return typeof saved === "number" && Number.isFinite(saved) && saved > 0 ? clampZoom(saved) : fallback;
  } catch {
    return fallback;
  }
}

export function saveZoom(app: App | undefined, mode: ZoomMode, value: number, mobile = false): void {
  try {
    app?.saveLocalStorage(zoomKey(mode, mobile), value);
  } catch {
    // Keep zoom usable in this pane when local storage is unavailable.
  }
}

export function zoomScroll(scroll: number, anchor: number, before: number, after: number): number {
  return Math.max(0, (scroll + anchor) * after / before - anchor);
}
export interface ZoomPoint { x: number; y: number }

/** Stable-root listeners survive schedule redraws during a pinch. */
export function bindPlannerZoom(root: HTMLElement, getZoom: () => number,
  change: (zoom: number, point: ZoomPoint) => void): () => void {
  const doc = root.ownerDocument;
  const win = doc.defaultView ?? window;
  const touches = new Map<number, ZoomPoint>();
  let pinchDistance = 0, pinchZoom = 1;
  let suppressClick = false;
  let resetTimer: number | undefined;
  let pan: ReturnType<typeof touchPan> | null = null;
  let stopGlide: (() => void) | undefined;
  const interrupt = () => { stopGlide?.(); stopGlide = undefined; };
  const surface = (target: EventTarget | null) => (target as Element | null)?.closest?.(".tasktime-tl-scroll, .tasktime-week-body, .tasktime-dial-viewport") as HTMLElement | null;
  const points = () => [...touches.values()];
  const distance = () => { const [a, b] = points(); return Math.hypot(a.x - b.x, a.y - b.y); };
  const wheel = (event: WheelEvent) => {
    if ((!event.ctrlKey && !event.metaKey) || !surface(event.target)) return;
    event.preventDefault(); event.stopPropagation();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
    change(clampZoom(getZoom() * Math.exp(-delta * 0.005)), { x: event.clientX, y: event.clientY });
  };
  const down = (event: PointerEvent) => {
    if (event.pointerType !== "touch" || !surface(event.target)) return;
    if (touches.size >= 2) { event.preventDefault(); event.stopPropagation(); return; }
    if (!touches.size) { suppressClick = false; win.clearTimeout(resetTimer); }
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 1) {
      const target = event.target as Element;
      const children = target.closest<HTMLElement>(".tasktime-week-block .tasktime-children");
      if (children || mobileUI(doc) || !target.closest(".tasktime-bar, .tasktime-week-block, .tasktime-seg:not(.is-empty)")) {
        const host = children ?? target.closest<HTMLElement>(".tasktime-week-horizontal") ?? surface(event.target)!;
        pan = touchPan(host, event, mobileUI(doc));
      }
      return;
    }
    event.preventDefault(); event.stopPropagation();
    // Cancel any one-finger task drag before the gesture becomes a zoom.
    const ids = [...touches.keys()];
    const saved = [...touches.entries()];
    for (const pointerId of ids) doc.dispatchEvent(new win.PointerEvent("pointercancel", { pointerId }));
    touches.clear(); for (const [id, point] of saved) touches.set(id, point);
    pan = null; suppressClick = true; win.clearTimeout(resetTimer);
    pinchDistance = Math.max(1, distance()); pinchZoom = getZoom();
    for (const id of ids) { try { root.setPointerCapture(id); } catch { /* pointer may have ended */ } }
  };
  const move = (event: PointerEvent) => {
    if (!touches.has(event.pointerId)) return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2 && pinchDistance) {
      event.preventDefault(); event.stopImmediatePropagation();
      const [a, b] = points();
      change(clampZoom(pinchZoom * distance() / pinchDistance), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    } else if (pan && pan.id === event.pointerId) {
      const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
      if (Math.hypot(dx, dy) < 6 && !suppressClick) return;
      if (selectingTime(doc, event)) return;
      event.preventDefault(); event.stopImmediatePropagation(); suppressClick = true;
      try { root.setPointerCapture(event.pointerId); } catch { /* optional */ }
      pan.move(event);
    }
  };
  const up = (event: PointerEvent) => {
    if (!touches.delete(event.pointerId)) return;
    if (event.type === "pointerup" && pan?.id === event.pointerId && suppressClick && mobileUI(doc)) {
      const host = pan.host;
      const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
      const step = periodSwipe(dx, dy, event.timeStamp - pan.time);
      if (step && host.matches(".tasktime-week-body") && host.scrollWidth <= host.clientWidth + 1) {
        root.querySelector<HTMLButtonElement>(step > 0 ? ".tasktime-next-period" : ".tasktime-previous-period")?.click();
      } else stopGlide = pan.glide(event);
    }
    try { root.releasePointerCapture(event.pointerId); } catch { /* optional */ }
    if (touches.size < 2) { pinchDistance = 0; pan = null; }
    if (!touches.size) resetTimer = win.setTimeout(() => { suppressClick = false; }, 300);
  };
  const click = (event: MouseEvent) => {
    if (suppressClick && surface(event.target)) { event.preventDefault(); event.stopImmediatePropagation(); }
  };
  const blur = () => {
    interrupt();
    for (const id of touches.keys()) { try { root.releasePointerCapture(id); } catch { /* optional */ } }
    touches.clear(); pan = null; pinchDistance = 0; suppressClick = false;
  };
  doc.addEventListener("pointerdown", interrupt, { capture: true });
  doc.addEventListener("wheel", interrupt, { passive: true, capture: true });
  doc.addEventListener("keydown", interrupt, { capture: true });
  root.addEventListener("wheel", wheel, { passive: false, capture: true });
  root.addEventListener("pointerdown", down, true);
  root.addEventListener("click", click, true);
  doc.addEventListener("pointermove", move, { passive: false, capture: true });
  doc.addEventListener("pointerup", up, true); doc.addEventListener("pointercancel", up, true);
  win.addEventListener("blur", blur);
  return () => {
    win.clearTimeout(resetTimer); blur();
    doc.removeEventListener("pointerdown", interrupt, { capture: true });
    doc.removeEventListener("wheel", interrupt, { capture: true });
    doc.removeEventListener("keydown", interrupt, { capture: true });
    root.removeEventListener("wheel", wheel, { capture: true }); root.removeEventListener("pointerdown", down, { capture: true }); root.removeEventListener("click", click, { capture: true });
    doc.removeEventListener("pointermove", move, { capture: true }); doc.removeEventListener("pointerup", up, { capture: true }); doc.removeEventListener("pointercancel", up, { capture: true });
    win.removeEventListener("blur", blur);
  };
}
