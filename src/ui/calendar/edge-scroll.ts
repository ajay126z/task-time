export type ScrollAxis = "x" | "y" | "both";

/** A shallow entry into the edge zone nudges the pane. The outer 10px run at full speed. */
function edgeStep(point: number, start: number, end: number, step: number) {
  const zone = Math.min(48, (end - start) / 4);
  const gap = Math.min(point - start, end - point);
  if (gap < 0 || gap >= zone) return 0;
  const pressure = Math.min(1, (zone - gap) / Math.max(1, zone - Math.min(10, zone / 2)));
  const pixels = Math.max(1, Math.round(step * pressure * pressure));
  return point - start < end - point ? -pixels : pixels;
}

/** Drive the nearest scrollable pane. Keep sticky weekday labels and the shared axis clear. */
export function scrollDragPane(node: Element | null, y: number, x?: number, step = 10, axis: ScrollAxis = "both"): boolean {
  while (node) {
    const pane = node as HTMLElement;
    if (pane.classList?.contains?.("tasktime-view")) break;
    const vertical = axis !== "x" && pane.clientHeight > 0 && pane.scrollHeight > pane.clientHeight;
    const horizontal = axis !== "y" && x !== undefined && pane.clientWidth > 0 && pane.scrollWidth > pane.clientWidth;
    if (vertical || horizontal) {
      const css = pane.ownerDocument?.defaultView?.getComputedStyle?.(pane);
      const canY = vertical && (!css || /auto|scroll/.test(css.overflowY));
      const canX = horizontal && (!css || /auto|scroll/.test(css.overflowX));
      if (canX || canY) {
        const rect = pane.getBoundingClientRect();
        const heading = pane.classList?.contains?.("tasktime-week-horizontal")
          ? pane.querySelector(".tasktime-week-horizontal-heading") : null;
        const fixed = heading?.querySelector(".tasktime-week-horizontal-allday") ?? heading?.querySelector(".tasktime-week-horizontal-label");
        const left = fixed?.getBoundingClientRect().right ?? rect.left;
        const top = heading?.getBoundingClientRect().bottom ?? rect.top;
        if (y >= top && y <= rect.bottom && (x === undefined || !rect.width || (x >= left && x <= rect.right))) {
          const beforeY = pane.scrollTop, beforeX = pane.scrollLeft;
          const dy = canY ? edgeStep(y, top, rect.bottom, step) : 0;
          const dx = canX && x !== undefined ? edgeStep(x, left, rect.right, step) : 0;
          if (dy) pane.scrollTop = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, beforeY + dy));
          if (dx) pane.scrollLeft = Math.max(0, Math.min(pane.scrollWidth - pane.clientWidth, beforeX + dx));
          if (pane.scrollTop !== beforeY || pane.scrollLeft !== beforeX) return true;
        }
      }
    }
    node = node.parentElement;
  }
  return false;
}

/** Recompute from the stationary pointer only when a frame actually moved the pane. */
export function edgeScroll(host: Element, replay: (event: PointerEvent) => void, followPointer = false, axis: ScrollAxis = "both",
  project?: (event: PointerEvent) => { clientX: number; clientY: number }) {
  const win = host.ownerDocument.defaultView;
  const reduced = win?.matchMedia?.("(prefers-reduced-motion: reduce)");
  let frame: number | undefined, point: PointerEvent | undefined, previous = 0;
  const tick = (time: number) => {
    frame = undefined;
    if (!point || host.isConnected === false) return;
    const speed = reduced?.matches ? 240 : 600;
    const step = Math.max(1, Math.round(speed * (previous ? Math.min(32, time - previous) : 1000 / 60) / 1000));
    const node = followPointer ? host.ownerDocument.elementFromPoint(point.clientX, point.clientY) : host;
    const root = host.closest?.(".tasktime-view");
    if (root && node && !root.contains(node)) return;
    const position = project?.(point) ?? point;
    if (!scrollDragPane(node, position.clientY, position.clientX, step, axis)) { previous = 0; return; }
    previous = time;
    replay(point);
  };
  return {
    update(event: PointerEvent) {
      point = event;
      if (frame === undefined) frame = win?.requestAnimationFrame?.(tick);
    },
    stop() {
      if (frame !== undefined) win?.cancelAnimationFrame(frame);
      previous = 0;
      point = undefined;
      frame = undefined;
    },
  };
}
