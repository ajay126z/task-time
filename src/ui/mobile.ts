import type { Modal } from "obsidian";

/** Use the owning window's Obsidian UI mode so a narrow desktop leaf stays desktop. */
export function mobileUI(doc?: Document) {
  return !!doc?.body?.classList?.contains?.("is-mobile");
}

/** Keep filtering local to the form, including when the keyboard overlays the planner. */
export function pinSearch(form: HTMLElement, page: HTMLElement, search: HTMLInputElement) {
  const reveal = () => {
    const padding = parseFloat(form.ownerDocument.defaultView!.getComputedStyle(form).paddingTop);
    form.scrollTop += page.getBoundingClientRect().top - form.getBoundingClientRect().top - padding;
  };
  search.addEventListener("focus", reveal);
  search.addEventListener("input", reveal);
  return reveal;
}

/** Keep one form and one set of actions. Only the presentation changes on phones. */
export function presentTaskSheet(modal: Modal, actions: HTMLElement, localScroll = false) {
  const { modalEl, containerEl, contentEl } = modal;
  const viewport = contentEl.ownerDocument.defaultView?.visualViewport;
  containerEl.addClass("tasktime-sheet-host");
  modalEl.addClass("tasktime-sheet");
  actions.addClass("tasktime-sheet-actions");
  modalEl.appendChild(actions);
  const fit = () => {
    if (!viewport) return;
    containerEl.style.setProperty("--tt-viewport", viewport.height + "px");
    containerEl.style.setProperty("--tt-viewport-top", viewport.offsetTop + "px");
    const input = contentEl.ownerDocument.activeElement;
    if (!localScroll && input && contentEl.contains(input) && !input.closest(".tasktime-category-options")) input.scrollIntoView({ block: "nearest" });
  };
  fit();
  viewport?.addEventListener("resize", fit);
  viewport?.addEventListener("scroll", fit);
  return () => {
    viewport?.removeEventListener("resize", fit);
    viewport?.removeEventListener("scroll", fit);
    actions.remove();
  };
}

/** A single horizontal gesture. Diagonal motion and slow edits stay with the calendar. */
export function periodSwipe(dx: number, dy: number, elapsed: number) {
  return elapsed >= 0 && elapsed < 650 && Math.abs(dx) >= 55 && Math.abs(dx) > 2 * Math.abs(dy)
    ? (dx < 0 ? 1 : -1) : 0;
}

/** Scroll the filter row only, leaving the calendar and its pane at their current offsets. */
export function revealFilter(legend: HTMLElement) {
  legend.ownerDocument?.defaultView?.requestAnimationFrame?.(() => {
    if (!legend.isConnected) return;
    const active = legend.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!active) { legend.scrollLeft = 0; return; }
    const pinned = legend.querySelector<HTMLElement>(".tasktime-all-categories");
    const box = legend.getBoundingClientRect(), chip = active.getBoundingClientRect();
    const left = box.left + (pinned?.offsetWidth ?? 0) + 4;
    if (chip.left < left) legend.scrollLeft += chip.left - left;
    else if (chip.right > box.right) legend.scrollLeft += chip.right - box.right + 4;
  });
}

export function compactHours(minutes: number) {
  if (minutes < 60) return minutes + "m";
  const hours = Math.floor(minutes / 60);
  return minutes % 60 ? hours + ":" + String(minutes % 60).padStart(2, "0") : hours + "h";
}
