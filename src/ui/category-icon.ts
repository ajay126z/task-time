import { getIcon } from "obsidian";

/** Resolve at display time because an icon from another plugin may be unavailable. */
export function addCategoryIcon(host: HTMLElement, id?: string) {
  const svg = id && getIcon(id);
  if (!svg) return false;
  svg.addClass("tasktime-category-icon");
  svg.setAttribute("aria-hidden", "true");
  host.prepend(svg);
  host.addClass("has-category-icon");
  return true;
}
