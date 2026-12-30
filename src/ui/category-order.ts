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
    handle.onpointermove = event => {
      if (event.pointerId !== e.pointerId || (!dragged && Math.abs(event.clientY - e.clientY) < 4)) return;
      dragged = true;
      row.addClass("is-reordering");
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
    const finish = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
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
