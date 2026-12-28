import { bindTaskContext, type TaskMenuPoint } from "../task-actions";

export const TOUCH_HOLD_MS = 500;

/** WebViews may send an untyped contextmenu before or after touch release.
 * Only an explicit mouse gesture can open it. Keyboard menus remain separate. */
export function bindTimelineTask(block: HTMLElement, open: (point: TaskMenuPoint) => void) {
  let mouseMenu = false;
  let menuAttempted = false;
  bindTaskContext(block, open, event => {
    const allow = mouseMenu && !("pointerType" in event && event.pointerType === "touch");
    mouseMenu = false;
    menuAttempted = !allow;
    return allow;
  });
  block.addEventListener("touchstart", event => {
    if ((event.target as Element).closest(".tasktime-children, .tasktime-task-link")) return;
    if (event.cancelable) event.preventDefault();
  }, { passive: false });

  return {
    begin(event: PointerEvent) {
      if (event.isPrimary === false) return false;
      mouseMenu = event.pointerType === "mouse" && (event.button === 2 || event.ctrlKey);
      menuAttempted = false;
      return event.pointerType !== "mouse" || (event.button === 0 && !event.ctrlKey);
    },
    held(down: PointerEvent, up: PointerEvent) {
      return down.pointerType === "touch" && (menuAttempted || up.timeStamp - down.timeStamp >= TOUCH_HOLD_MS);
    },
  };
}
