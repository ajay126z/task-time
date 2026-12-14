import { setIcon, setTooltip } from "obsidian";

export function iconButton(nav: HTMLElement, icon: string, label: string, onClick: () => void) {
  const b = nav.createEl("button", { cls: "clickable-icon tasktime-icon-button", attr: { type: "button", "aria-label": label } });
  setIcon(b, icon);
  b.onclick = onClick;
  setTooltip(b, label);
  return b;
}
