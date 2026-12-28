/** Drive the nearest scrollable pane. Keep sticky weekday labels and the shared axis clear. */
export function scrollDragPane(node: Element | null, y: number, x?: number, step = 10): boolean {
  while (node) {
    const pane = node as HTMLElement;
    if (pane.classList?.contains?.("tasktime-view")) break;
    const vertical = pane.clientHeight > 0 && pane.scrollHeight > pane.clientHeight;
    const horizontal = x !== undefined && pane.clientWidth > 0 && pane.scrollWidth > pane.clientWidth;
    if (vertical || horizontal) {
      const rect = pane.getBoundingClientRect();
      const css = pane.ownerDocument?.defaultView?.getComputedStyle?.(pane);
      const week = pane.classList?.contains?.("tasktime-week-horizontal");
      const left = rect.left + (week ? pane.classList.contains("without-all-day") ? 88 : 228 : 0);
      const top = rect.top + (week ? 30 : 0);
      const direction = (point: number, start: number, end: number) => {
        const edge = Math.min(36, (end - start) / 4);
        return point < start + edge ? -1 : point > end - edge ? 1 : 0;
      };
      if (y >= top && y <= rect.bottom && (x === undefined || !rect.width || (x >= left && x <= rect.right))) {
        const beforeY = pane.scrollTop, beforeX = pane.scrollLeft;
        if (vertical && (!css || /auto|scroll/.test(css.overflowY))) {
          const dy = direction(y, top, rect.bottom);
          if (dy) pane.scrollTop = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, beforeY + dy * step));
        }
        if (horizontal && x !== undefined && (!css || /auto|scroll/.test(css.overflowX))) {
          const dx = direction(x, left, rect.right);
          if (dx) pane.scrollLeft = Math.max(0, Math.min(pane.scrollWidth - pane.clientWidth, beforeX + dx * step));
        }
        if (pane.scrollTop !== beforeY || pane.scrollLeft !== beforeX) return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

/** Recompute from the stationary pointer only when a frame actually moved the pane. */
export function edgeScroll(host: Element, replay: (event: PointerEvent) => void, followPointer = false) {
  const win = host.ownerDocument.defaultView;
  let frame: number | undefined, point: PointerEvent | undefined, previous = 0;
  const tick = (time: number) => {
    frame = undefined;
    if (!point || host.isConnected === false) return;
    const reduced = win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const speed = reduced ? 240 : 600;
    const step = Math.max(1, Math.round(speed * (previous ? Math.min(32, time - previous) : 1000 / 60) / 1000));
    const node = followPointer ? host.ownerDocument.elementFromPoint(point.clientX, point.clientY) : host;
    const root = host.closest?.(".tasktime-view");
    if (root && node && !root.contains(node)) return;
    if (!scrollDragPane(node, point.clientY, point.clientX, step)) { previous = 0; return; }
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
      point = undefined;
      frame = undefined;
    },
  };
}
