import { Menu, setIcon, setTooltip } from "obsidian";

export function plannerTooltip(element: HTMLElement, text: string) {
  if (!element.closest?.(".tasktime-no-tooltips")) setTooltip(element, text);
}

export function iconButton(nav: HTMLElement, icon: string, label: string, onClick: () => void) {
  const b = nav.createEl("button", { cls: "clickable-icon tasktime-icon-button", attr: { type: "button", "aria-label": label } });
  setIcon(b, icon);
  b.onclick = onClick;
  plannerTooltip(b, label);
  return b;
}

/** A native selection can deliver its callback again during dismissal. */
export function oncePerOpening(action: () => void) {
  let handled = false;
  return () => {
    if (handled) return;
    handled = true;
    action();
  };
}

// Toolbar buttons are replaced during refresh. Keep the session on the pane.
const active = new WeakMap<HTMLElement, Menu>();
const dismissed = new WeakMap<HTMLElement, number>();

export function mobileMenuTrigger(trigger: HTMLElement, pane: HTMLElement, populate: (menu: Menu) => void) {
  // A fresh pointer press is intentional, even immediately after dismissal.
  trigger.addEventListener("pointerdown", () => dismissed.delete(pane));
  return (event: MouseEvent) => {
    if (active.has(pane)) return;
    // Ignore a trailing pointer click delivered through the closing native menu.
    // Keyboard and assistive clicks have detail zero.
    const lastHide = dismissed.get(pane);
    if (lastHide !== undefined && event?.detail > 0 && Date.now() - lastHide < 350) return;
    showPlannerMenu(trigger, populate, pane);
  };
}

/** Let Obsidian choose native or in-app presentation in the trigger's window. */
export function showPlannerMenu(trigger: HTMLElement, populate: (menu: Menu) => void, pane?: HTMLElement) {
  if (trigger.getAttribute("aria-expanded") === "true") return;
  const menu = new Menu();
  populate(menu);
  const bounds = trigger.getBoundingClientRect();
  trigger.setAttribute("aria-expanded", "true");
  if (pane) active.set(pane, menu);
  const release = oncePerOpening(() => {
    trigger.setAttribute("aria-expanded", "false");
    if (pane) {
      active.delete(pane);
      dismissed.set(pane, Date.now());
    }
  });
  menu.onHide(release);
  try {
    menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, trigger.ownerDocument);
  } catch (error) {
    release();
    throw error;
  }
}
