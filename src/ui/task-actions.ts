/** Leave nested links, checkboxes, menus and checklist controls to their native handlers. */
export function bindEntryKeys(host: HTMLElement, open: () => void) {
  host.setAttribute("tabindex", "0");
  host.setAttribute("aria-keyshortcuts", "Enter Space Shift+F10");
  host.addEventListener("keydown", event => {
    if (event.target !== host || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.shiftKey || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) open();
  });
}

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
