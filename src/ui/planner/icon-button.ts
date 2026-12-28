import { setIcon, setTooltip } from "obsidian";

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
