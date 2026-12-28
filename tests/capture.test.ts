import { expect, it, vi } from "vitest";
vi.mock("obsidian", () => ({ ItemView: class {}, Modal: class {}, Notice: vi.fn() }));
import { TaskTimeView } from "../src/ui/view";
it("opens the selected time in a dialog and clears the preview on close", () => {
  const openActivityModal = vi.fn(), render = vi.fn();
  const view = Object.assign(Object.create(TaskTimeView.prototype), {
    date: "2026-12-09", plugin: { openActivityModal }, render,
  });
  view.focusCapture("2026-12-09", 600, 45);
  expect(view.captureSpan).toEqual({ start: 600, duration: 45 });
  expect(openActivityModal).toHaveBeenCalledWith("2026-12-09", undefined, { start: 600, duration: 45, fromSelection: true }, undefined, expect.any(Function));
  openActivityModal.mock.calls[0][4]();
  expect(view.captureSpan).toBeUndefined();
  expect(render).toHaveBeenCalledTimes(2);
});
