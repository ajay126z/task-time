export interface TaskMenuPoint { x: number; y: number }
/** Mouse context menu and the standard keyboard context-menu gesture. */
export function bindTaskContext(element: Element, open: (point: TaskMenuPoint) => void, allowMouseMenu?: (event: MouseEvent) => boolean) {
  element.addEventListener("contextmenu", (raw) => {
    const event = raw as MouseEvent;
    event.preventDefault(); event.stopPropagation();
    if (allowMouseMenu && !allowMouseMenu(event)) return;
    open({ x: event.clientX, y: event.clientY });
  });
  element.addEventListener("keydown", (raw) => {
    const event = raw as KeyboardEvent;
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault(); event.stopPropagation();
    const rect = element.getBoundingClientRect(); open({ x: rect.left, y: rect.bottom });
  });
}
