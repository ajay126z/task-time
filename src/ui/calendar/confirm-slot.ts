/** A drop may finish while rendering is deferred. Locate its saved time in the next frame. */
export function confirmSlot(root: HTMLElement, slot: { date: string; start: number }, current: () => boolean) {
  const win = root.ownerDocument.defaultView;
  if (!win || win.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  win.requestAnimationFrame(() => {
    if (!root.isConnected || !current()) return;
    const nodes = root.querySelectorAll('[data-tt-slot="' + slot.date + "/" + slot.start + '"]');
    if (!nodes.length) return;
    nodes.forEach(node => node.classList.add("tasktime-slot-saved"));
    win.setTimeout(() => {
      nodes.forEach(node => node.classList.remove("tasktime-slot-saved"));
    }, 520);
  });
}
