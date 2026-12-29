import { Modal, type App } from "obsidian";
import { iconButton } from "./icon-button";
import { periodSwipe } from "../mobile";

export function bindDateSwipe(nav: HTMLElement, move: (step: number) => void) {
  let start: PointerEvent | undefined;
  let suppress = false;
  nav.addEventListener("pointerdown", event => {
    suppress = false;
    start = event.pointerType === "touch" && event.isPrimary ? event : undefined;
  });
  nav.addEventListener("pointermove", event => {
    if (!start || start.pointerId !== event.pointerId || Math.abs(event.clientX - start.clientX) < 10) return;
    suppress = true;
    try { nav.setPointerCapture(event.pointerId); } catch { /* Capture may have ended. */ }
  });
  nav.addEventListener("pointercancel", () => { start = undefined; });
  nav.addEventListener("pointerup", event => {
    if (!start || start.pointerId !== event.pointerId) return;
    const step = periodSwipe(event.clientX - start.clientX, event.clientY - start.clientY, event.timeStamp - start.timeStamp);
    start = undefined;
    if (step) { event.preventDefault(); move(step); }
  });
  nav.addEventListener("click", event => {
    if (suppress && event.detail) { event.preventDefault(); event.stopImmediatePropagation(); }
    suppress = false;
  }, true);
}

/** Temporarily host the live planner in an Obsidian modal. Its leaf and state survive dismissal. */
export function mobileScreen(app: App, root: HTMLElement, onChange: () => void) {
  let active: Modal | undefined;
  function toggle() {
    if (active) { active.close(); return; }
    const parent = root.parentElement;
    if (!parent) return;
    const sibling = root.nextSibling;
    const sheet = new Modal(app);
    sheet.onOpen = () => {
      sheet.modalEl.addClass("tasktime-fullscreen");
      sheet.setTitle("TaskTime");
      sheet.contentEl.appendChild(root);
      onChange();
      iconButton(sheet.titleEl, "minimize-2", "Exit full screen", () => sheet.close());
    };
    sheet.onClose = () => {
      parent.insertBefore(root, sibling?.parentNode === parent ? sibling : null);
      active = undefined;
      onChange();
    };
    active = sheet;
    sheet.open();
  }
  return { toggle, get active() { return !!active; }, close: () => active?.close() };
}
