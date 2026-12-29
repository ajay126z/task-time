/** One-finger panning for surfaces whose native touch gestures are disabled for pinch zoom. */
export function touchPan(host: HTMLElement, down: PointerEvent, mobile: boolean) {
  const win = host.ownerDocument.defaultView;
  // A fitted dial or horizontal strip has no vertical travel of its own.
  const parent = mobile && host.scrollHeight <= host.clientHeight + 1 &&
    host.matches?.(".tasktime-dial-viewport, .tasktime-tl-scroll")
    ? host.closest<HTMLElement>(".tasktime-clock-pane") : null;
  const vertical = parent && parent.scrollHeight > parent.clientHeight ? parent : host;
  const left = host.scrollLeft, top = vertical.scrollTop;
  let lastX = down.clientX, lastY = down.clientY, lastTime = down.timeStamp;
  let vx = 0, vy = 0;
  let axis: "x" | "y" | "both" | undefined;

  function move(event: PointerEvent) {
    const dx = event.clientX - down.clientX, dy = event.clientY - down.clientY;
    if (!axis) {
      axis = !mobile ? "both" : Math.abs(dx) > 2 * Math.abs(dy) ? "x" :
        Math.abs(dy) > 2 * Math.abs(dx) ? "y" : "both";
    }
    const dt = Math.max(8, event.timeStamp - lastTime);
    const weight = dt > 60 ? 1 : 0.55;
    if (axis !== "y") {
      host.scrollLeft = left - dx;
      vx += weight * ((lastX - event.clientX) / dt - vx);
    }
    if (axis !== "x") {
      vertical.scrollTop = top - dy;
      vy += weight * ((lastY - event.clientY) / dt - vy);
    }
    lastTime = event.timeStamp;
    lastX = event.clientX;
    lastY = event.clientY;
  }

  function glide(up: PointerEvent) {
    if (!mobile || !win?.requestAnimationFrame || up.timeStamp - lastTime > 65 ||
      win.matchMedia?.("(prefers-reduced-motion: reduce)").matches || Math.hypot(vx, vy) < 0.18) return;
    const limit = (v: number) => Math.min(2, Math.max(-2, v));
    const x = host.scrollLeft, y = vertical.scrollTop;
    let start: number | undefined;
    const tick = (time: number) => {
      if (!host.isConnected || !vertical.isConnected) return;
      start ??= time;
      const elapsed = time - start + 16;
      const distance = 135 * (1 - Math.exp(-elapsed / 135));
      if (vx) host.scrollLeft = x + limit(vx) * distance;
      if (vy) vertical.scrollTop = y + limit(vy) * distance;
      if (elapsed < 480) frame = win.requestAnimationFrame(tick);
    };
    let frame = win.requestAnimationFrame(tick);
    return () => win.cancelAnimationFrame(frame);
  }
  return { host, id: down.pointerId, x: down.clientX, y: down.clientY, time: down.timeStamp, move, glide };
}
