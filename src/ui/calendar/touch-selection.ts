import { trackTaskDrag } from "./drag-lifecycle";

type Point = { x: number; y: number };
type Grip = Point & { begin: (event: PointerEvent) => void };
const selections = new WeakMap<Document, { host: Element; clear(): void }>();
const direct = new WeakMap<PointerEvent, "body" | "grip">();

export function selectedTouch(event: PointerEvent) { return direct.get(event); }

/** Resolve the original contact once. Keep the middle available for moving even on short entries. */
export function touchEdge(event: PointerEvent, el: Element, horizontal: boolean, startVisible: boolean, endVisible: boolean) {
  const rect = el.getBoundingClientRect();
  const length = horizontal ? rect.width : rect.height;
  const position = horizontal ? event.clientX - rect.left : event.clientY - rect.top;
  const edge = Math.min(16, length * 0.28);
  if (length <= 0) return "move";
  if (startVisible && position <= edge) return "start";
  if (endVisible && position >= length - edge) return "end";
  return "move";
}

/** A handle straddles the card boundary. Use the change from the original
 * contact, anchored inside the card, for bounds checks and edge scrolling. */
export function gripProjection(down: PointerEvent, el: Element, horizontal: boolean, end: boolean) {
  if (selectedTouch(down) !== "grip" || down.pointerType !== "touch") return;
  const r = el.getBoundingClientRect();
  const inset = Math.min(16, (horizontal ? r.height : r.width) / 2);
  const x = (end ? r.right : r.left) + (horizontal ? 0 : end ? -inset : inset);
  const y = (end ? r.bottom : r.top) + (horizontal ? end ? -inset : inset : 0);
  return (event: PointerEvent) => ({
    clientX: x + event.clientX - down.clientX, clientY: y + event.clientY - down.clientY,
  });
}

export function clearTouchSelection(root: HTMLElement) {
  const selected = selections.get(root.ownerDocument);
  if (selected && root.contains(selected.host)) selected.clear();
}

/** Handles live outside clipped bars. Dismiss them when the geometry changes. */
export function selectTouch(parts: Element[], start?: Grip, end?: Grip) {
  const host = parts[0];
  if (!host?.isConnected) return;
  const doc = host.ownerDocument, win = doc.defaultView;
  if (!win) return;
  selections.get(doc)?.clear();
  const handles: HTMLElement[] = [];
  const status = doc.body.createDiv({ cls: "tasktime-touch-status", attr: { role: "status", "aria-atomic": "true" } });
  status.textContent = [host.getAttribute("aria-label"), "Selected. Drag the center to move.",
    start || end ? "Drag an edge or a handle to resize." : ""].filter(Boolean).join(" ");
  function clear() {
    if (selections.get(doc)?.clear !== clear) return;
    selections.delete(doc);
    untrack();
    status.remove();
    for (const node of handles) node.remove();
    for (const part of parts) part.classList.remove("tasktime-touch-selected");
    doc.removeEventListener("pointerdown", outside, true);
    doc.removeEventListener("scroll", clear, true);
    doc.removeEventListener("keydown", key, true);
    win?.removeEventListener("blur", clear);
    win?.removeEventListener("resize", clear);
  }
  function outside(event: PointerEvent) {
    if (handles.includes(event.target as HTMLElement)) return;
    if (event.pointerType === "touch" && parts.some(part => part.contains(event.target as Node))) direct.set(event, "body");
    clear();
  }
  function key(event: KeyboardEvent) {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); clear(); }
  }
  const untrack = trackTaskDrag(host, clear);
  selections.set(doc, { host, clear });
  for (const part of parts) part.classList.add("tasktime-touch-selected");
  const spacing = 60;
  const margin = spacing / 2 + 24;
  const close = start && end && Math.max(Math.abs(start.x - end.x), Math.abs(start.y - end.y)) < spacing;
  for (const [index, grip] of [start, end].entries()) {
    if (!grip) continue;
    const handle = doc.body.createDiv({ cls: "tasktime-resize-grip", attr: { "aria-hidden": "true" } });
    handles.push(handle);
    // Separate short arcs along their actual direction, even across twelve.
    const shift = close && start && end ? (index ? 1 : -1) * (end.x >= start.x ? 1 : -1) * (spacing - Math.abs(end.x - start.x)) / 2 : 0;
    const center = close && start && end ? (start.x + end.x) / 2 : 0;
    const correction = close ? Math.max(margin, Math.min(win.innerWidth - margin, center)) - center : 0;
    handle.setCssProps({ "--tt-x": grip.x + shift + correction + "px", "--tt-y": grip.y + "px" });
    handle.oncontextmenu = event => event.preventDefault();
    handle.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      clear();
      direct.set(event, "grip");
      grip.begin(event);
    };
  }
  doc.addEventListener("pointerdown", outside, true);
  doc.addEventListener("scroll", clear, true);
  doc.addEventListener("keydown", key, true);
  win.addEventListener("blur", clear);
  win.addEventListener("resize", clear);
  return clear;
}

export function barGrip(el: Element, horizontal: boolean, end: boolean, begin: Grip["begin"]): Grip | undefined {
  const rect = el.getBoundingClientRect();
  const x = end ? rect.right : rect.left, y = end ? rect.bottom : rect.top;
  const week = el.closest(".tasktime-week-horizontal");
  const heading = week?.querySelector(".tasktime-week-horizontal-heading");
  const fixed = heading?.querySelector(".tasktime-week-horizontal-allday") ?? heading?.querySelector(".tasktime-week-horizontal-label");
  if (heading && fixed && (x < fixed.getBoundingClientRect().right || y < heading.getBoundingClientRect().bottom)) return;
  const viewport = (week ??
    el.closest(".tasktime-week-body, .tasktime-tl-scroll"))?.getBoundingClientRect();
  if (viewport && (rect.right <= viewport.left || rect.left >= viewport.right ||
    rect.bottom <= viewport.top || rect.top >= viewport.bottom ||
    (horizontal ? x < viewport.left || x > viewport.right : y < viewport.top || y > viewport.bottom))) return;
  return { x, y, begin };
}

/** Preserve the original footprint without cloning links, ids or interactive children. */
export function touchOrigin(el: HTMLElement) {
  const parent = el.offsetParent;
  if (!parent) return;
  const marker = parent.createDiv({ cls: "tasktime-touch-footprint" });
  marker.setCssProps({ "--tt-left": el.offsetLeft + "px", "--tt-top": el.offsetTop + "px",
    "--tt-width": el.offsetWidth + "px", "--tt-height": el.offsetHeight + "px" });
  const tint = el.style.getPropertyValue("--tt-tint");
  if (tint) marker.style.setProperty("--tt-tint", tint);
  return marker;
}
