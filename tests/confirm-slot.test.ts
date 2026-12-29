import { expect, it, vi } from "vitest";
import { confirmSlot } from "../src/ui/calendar/confirm-slot";

const slot = { date: "2026-12-23", start: 515 };
function fixture(reduced = false) {
  const nodes = Array.from({ length: 2 }, () => ({ classList: { add: vi.fn(), remove: vi.fn() } }));
  const frames: Array<() => void> = [], timers: Array<() => void> = [];
  const root = {
    isConnected: true, querySelectorAll: vi.fn(() => nodes),
    ownerDocument: { defaultView: {
      matchMedia: () => ({ matches: reduced }),
      requestAnimationFrame: (fn: () => void) => frames.push(fn),
      setTimeout: (fn: () => void) => timers.push(fn),
    } },
  };
  return { root, nodes, frames, timers };
}

it("confirms every visible piece of the saved slot after redraw and clears its highlight", () => {
  const { root, nodes, frames, timers } = fixture();
  confirmSlot(root as unknown as HTMLElement, slot, () => true);
  expect(root.querySelectorAll).not.toHaveBeenCalled();
  frames[0]();
  expect(root.querySelectorAll).toHaveBeenCalledWith('[data-tt-slot="2026-12-23/515"]');
  for (const node of nodes) expect(node.classList.add).toHaveBeenCalledWith("tasktime-slot-saved");
  timers[0]();
  for (const node of nodes) expect(node.classList.remove).toHaveBeenCalledWith("tasktime-slot-saved");
});

it.each(["reduced motion", "stale transaction", "closed pane"])("skips slot animation for %s", mode => {
  const { root, frames, timers } = fixture(mode === "reduced motion");
  confirmSlot(root as unknown as HTMLElement, slot, () => mode !== "stale transaction");
  root.isConnected = mode !== "closed pane";
  frames[0]?.();
  expect(root.querySelectorAll).not.toHaveBeenCalled();
  expect(timers).toHaveLength(0);
});
