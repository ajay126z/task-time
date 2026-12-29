import { expect, it, vi } from "vitest";
import { panelSide, resizeSidePanel } from "../src/ui/planner/desktop-panel";

it("chooses a panel by leaf width and always stacks on mobile", () => {
  const pane = (clientWidth: number, mobile = false) => ({
    clientWidth, ownerDocument: { body: { classList: { contains: () => mobile } } },
  }) as unknown as HTMLElement;
  expect(panelSide(pane(899), "auto")).toBeUndefined();
  expect(panelSide(pane(900), "auto")).toBe("right");
  expect(panelSide(pane(699), "right")).toBeUndefined();
  expect(panelSide(pane(700), "left")).toBe("left");
  expect(panelSide(pane(1400), "bottom")).toBeUndefined();
  for (const position of ["auto", "left", "right", "bottom"] as const) {
    expect(panelSide(pane(1400, true), position)).toBeUndefined();
  }
});

it.each(["left", "right"] as const)("resizes the %s panel and rolls back cancelled drags", side => {
  const app = { loadLocalStorage: () => 310, saveLocalStorage: vi.fn() };
  const context = { render: vi.fn(), plugin: { app }, mode: "week", busy: false, dirty: false };
  const split = { addClass: vi.fn(), setAttribute: vi.fn(), clientWidth: 1000, style: { setProperty: vi.fn() } };
  const divider = { setAttribute: vi.fn(), setPointerCapture: vi.fn() } as unknown as HTMLElement;
  resizeSidePanel(context as never, split as never, divider, side);
  const event = (type: string, clientX: number) =>
    ({ button: 0, pointerId: 1, preventDefault: vi.fn(), type, clientX }) as unknown as PointerEvent;
  divider.onpointerdown!(event("pointerdown", 300));
  divider.onpointermove!(event("pointermove", side === "left" ? 800 : 0));
  expect(divider.setAttribute).toHaveBeenCalledWith("aria-valuenow", "460");
  context.dirty = true;
  divider.onpointercancel!(event("pointercancel", 0));
  expect(divider.setAttribute).toHaveBeenLastCalledWith("aria-valuetext", "310 pixels");
  expect(context.busy).toBe(false);
  expect(context.render).toHaveBeenCalledTimes(1);
  expect(app.saveLocalStorage).not.toHaveBeenCalled();
  divider.onpointerdown!(event("pointerdown", 300));
  divider.onpointermove!(event("pointermove", 340));
  divider.onpointerup!(event("pointerup", 340));
  expect(app.saveLocalStorage).toHaveBeenCalledWith("tasktime:panel-width:week", side === "left" ? 350 : 270);
});
