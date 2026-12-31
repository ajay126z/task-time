import { Menu, setIcon } from "obsidian";

export interface TreeOrder {
  menu(menu: Menu): void;
  locate(hit: Element, event: PointerEvent): { target: HTMLElement; marker: string; commit?: () => void; hint: string } | undefined;
}

/** Quick Add stays flat. Only the organizer supplies hierarchy-aware drop targets. */
export function orderHandle(host: HTMLElement, row: HTMLElement, peers: () => HTMLElement[], move: (offset: number) => void, tree?: TreeOrder) {
  const handle = host.createEl("button", { type: "button", cls: "tasktime-order-grip" });
  setIcon(handle, "grip-vertical");
  handle.title = "Drag to reorder or use the arrow keys";
  // Keep the settings sheet from taking over a grip drag. Leave taps and
  // gestures starting elsewhere on the row to their normal handlers.
  handle.addEventListener("touchstart", event => event.stopPropagation(), { passive: true });
  handle.addEventListener("touchmove", event => {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  }, { passive: false });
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
    tree?.menu(menu);
    const rect = handle.getBoundingClientRect();
    menu.showAtPosition({ x: rect.left, y: rect.bottom });
  };
  handle.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.pointerType === "touch") e.stopPropagation();
    dragged = false;
    handle.setPointerCapture(e.pointerId);
    let target: HTMLElement | undefined;
    let offset = 0;
    let commit: (() => void) | undefined;
    const hint = tree ? row.ownerDocument.body.createDiv({ cls: "tasktime-drop-hint" }) : undefined;
    if (hint) hint.hidden = true;
    const reset = () => {
      target?.removeClass("is-drop-before", "is-drop-after", "is-drop-inside", "is-drop-invalid", "is-drop-first");
      commit = undefined;
      if (hint) hint.hidden = true;
      target = undefined;
      offset = 0;
    };
    const win = row.ownerDocument.defaultView;
    let scroller: HTMLElement | null = null;
    if (win) {
      scroller = row.parentElement;
      while (scroller && (scroller.scrollHeight <= scroller.clientHeight ||
        !/auto|scroll/.test(win.getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    }
    let frame = 0;
    let point = e;
    const locate = (event: PointerEvent) => {
      reset();
      const hit = row.ownerDocument.elementFromPoint(event.clientX, event.clientY);
      if (!hit || !row.parentElement?.contains(hit)) return;
      if (tree && hint) {
        const drop = tree.locate(hit, event);
        if (!drop) return;
        target = drop.target;
        target.addClass(drop.marker);
        commit = drop.commit;
        hint.setText(drop.hint);
        hint.hidden = false;
        hint.style.left = Math.max(4, event.clientX - hint.offsetWidth - 12) + "px";
        hint.style.top = Math.max(4, event.clientY - hint.offsetHeight - 12) + "px";
        return;
      }
      const rows = peers();
      const at = rows.indexOf(row);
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
      const list = row.parentElement?.getBoundingClientRect();
      if (!list || y < rect.top || y > rect.bottom) return;
      // Stop at the list boundaries, even when the settings pane continues.
      const ownScroll = scroller === row.parentElement;
      const up = ownScroll ? 6 : Math.max(0, rect.top - list.top);
      const down = ownScroll ? 6 : Math.max(0, list.bottom - rect.bottom);
      const delta = y < rect.top + 40 ? -Math.min(6, up) : y > rect.bottom - 40 ? Math.min(6, down) : 0;
      if (!delta || point.clientX < rect.left || point.clientX > rect.right) return;
      const before = scroller.scrollTop;
      scroller.scrollTop += delta;
      if (scroller.scrollTop === before) return;
      locate(point);
      frame = win.requestAnimationFrame(scroll);
    };
    handle.onpointermove = event => {
      if (event.pointerId !== e.pointerId || (!dragged && Math.hypot(event.clientY - e.clientY, event.clientX - e.clientX) < 4)) return;
      if (event.pointerType === "touch") event.stopPropagation();
      dragged = true;
      point = event;
      row.addClass("is-reordering");
      locate(event);
      if (scroller && win && !frame) frame = win.requestAnimationFrame(scroll);
    };
    const finish = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      if (frame) win?.cancelAnimationFrame(frame);
      const delta = offset, apply = commit;
      hint?.remove();
      row.ownerDocument.removeEventListener("keydown", escape, true);
      reset();
      row.removeClass("is-reordering");
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = null;
      if (event.type === "pointerup") {
        if (apply) { apply(); handle.focus({ preventScroll: true }); }
        else if (delta) step(delta);
      }
    };
    const escape = (key: KeyboardEvent) => {
      if (key.key !== "Escape") return;
      key.preventDefault(); key.stopPropagation();
      dragged = true;
      finish(e);
    };
    row.ownerDocument.addEventListener("keydown", escape, true);
    handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = finish;
  };
  return handle;
}
