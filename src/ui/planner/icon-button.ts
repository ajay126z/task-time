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

/** Let Obsidian choose native or in-app presentation in the trigger's window. */
export function showPlannerMenu(trigger: HTMLElement, populate: (menu: Menu) => void) {
  if (trigger.getAttribute("aria-expanded") === "true") return;
  const menu = new Menu();
  populate(menu);
  const bounds = trigger.getBoundingClientRect();
  trigger.setAttribute("aria-expanded", "true");
  menu.onHide(() => trigger.setAttribute("aria-expanded", "false"));
  menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, trigger.ownerDocument);
}
