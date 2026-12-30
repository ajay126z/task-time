import { mobileUI } from "./mobile";
import { Menu, setIcon } from "obsidian";

/** Resolve targets within a sibling list, so reordering never changes a tag path. */
export function orderHandle(host: HTMLElement, row: HTMLElement, peers: () => HTMLElement[], move: (offset: number) => void) {
  const handle = host.createEl("button", { type: "button", cls: "tasktime-order-grip" });
  setIcon(handle, "grip-vertical");
  handle.title = "Drag to reorder or use the arrow keys";
  const step = (offset: number) => {
    move(offset);
    handle.focus({ preventScroll: true });
  };
  handle.onkeydown = e => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    step(e.key === "ArrowUp" ? -1 : 1);
  };
  let dragged = false;
  handle.onclick = e => {
    if (dragged && e.detail) return;
    const rows = peers();
    const at = rows.indexOf(row);
    const menu = new Menu();
    for (const offset of [-1, 1]) menu.addItem(item => item.setTitle(offset < 0 ? "Move up" : "Move down")
      .setDisabled(!rows[at + offset]).onClick(() => step(offset)));
    const rect = handle.getBoundingClientRect();
    menu.showAtPosition({ x: rect.left, y: rect.bottom });
  };
  handle.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    dragged = false;
    handle.setPointerCapture(e.pointerId);
    let target: HTMLElement | undefined;
    let offset = 0;
    const reset = () => {
      target?.removeClass("is-drop-before", "is-drop-after");
      target = undefined;
      offset = 0;
    };
    const win = row.ownerDocument.defaultView;
    let scroller: HTMLElement | null = null;
    if (win && mobileUI(row.ownerDocument)) {
      scroller = row.parentElement;
      while (scroller && (scroller.scrollHeight <= scroller.clientHeight ||
        !/auto|scroll/.test(win.getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    }
    let frame = 0;
    let point = e;
    const locate = (event: PointerEvent) => {
      reset();
      const rows = peers();
      const at = rows.indexOf(row);
      const hit = row.ownerDocument.elementFromPoint(event.clientX, event.clientY);
      if (!hit || !row.parentElement?.contains(hit)) return;
      const index = rows.findIndex(el => el.contains(hit));
      if (index < 0 || index === at) return;
      target = rows[index];
      offset = index - at;
      target.addClass(offset < 0 ? "is-drop-before" : "is-drop-after");
    };
    const scroll = () => {
      frame = 0;
      if (!scroller || !win || !handle.isConnected) return;
      const rect = scroller.getBoundingClientRect();
      const y = point.clientY;
      const delta = y < rect.top + 40 ? -6 : y > rect.bottom - 40 ? 6 : 0;
      if (!delta || point.clientX < rect.left || point.clientX > rect.right) return;
      const before = scroller.scrollTop;
      scroller.scrollTop += delta;
      if (scroller.scrollTop === before) return;
      locate(point);
      frame = win.requestAnimationFrame(scroll);
    };
    handle.onpointermove = event => {
      if (event.pointerId !== e.pointerId || (!dragged && Math.abs(event.clientY - e.clientY) < 4)) return;
      dragged = true;
      point = event;
      row.addClass("is-reordering");
      locate(event);
      if (scroller && win && !frame) frame = win.requestAnimationFrame(scroll);
    };
    const finish = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      if (frame) win?.cancelAnimationFrame(frame);
      const delta = offset;
      reset();
      row.removeClass("is-reordering");
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = null;
      if (event.type === "pointerup" && delta) step(delta);
    };
    handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = finish;
  };
  return handle;
}
