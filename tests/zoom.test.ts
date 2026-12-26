import { bindRangeSelection } from "../src/ui/calendar/range-selection";
import { afterEach, describe, expect, it, vi } from "vitest";
import { bindPlannerZoom, clampZoom, loadZoom, saveZoom, zoomScroll } from "../src/ui/calendar/zoom";
class Pointer extends Event {
  button = 0;
  pointerId: number; pointerType: string; clientX: number; clientY: number;
  constructor(type: string, init: { pointerId?: number; pointerType?: string; clientX?: number; clientY?: number } = {}) {
    super(type, { cancelable: true });
    this.pointerId = init.pointerId ?? 1; this.pointerType = init.pointerType ?? "touch";
    this.clientX = init.clientX ?? 0; this.clientY = init.clientY ?? 0;
  }
}
class Surface extends EventTarget {
  ownerDocument = Object.assign(new EventTarget(), { defaultView: new EventTarget() });
  scrollLeft = 300; scrollTop = 200;
  closest(selector: string) { return selector.includes(".tasktime-tl-scroll") ? this : null; }
  setPointerCapture(_id: number) {}
  releasePointerCapture(_id: number) {}
}
function fixture() {
  vi.stubGlobal("PointerEvent", Pointer);
  vi.stubGlobal("window", { setTimeout, clearTimeout });
  const root = new Surface(); let zoom = 1;
  const change = vi.fn((value: number) => { zoom = value; });
  const dispose = bindPlannerZoom(root as unknown as HTMLElement, () => zoom, change);
  const touch = (type: string, id: number, x: number, y = 100) => {
    const event = new Pointer(type, { pointerId: id, clientX: x, clientY: y });
    (type === "pointerdown" ? root : root.ownerDocument).dispatchEvent(event); return event;
  };
  const wheel = (ctrlKey: boolean, deltaY = -100) => {
    const event = Object.assign(new Event("wheel", { cancelable: true }), { ctrlKey, metaKey: false, deltaY, deltaMode: 0, clientX: 150, clientY: 100 });
    root.dispatchEvent(event); return event;
  };
  return { root, change, dispose, touch, wheel };
}
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
describe("planner zoom", () => {
  it.each(["pan", "hold", "pinch", "escape"])("shares empty time with touch %s", action => {
    vi.useFakeTimers();
    const f = fixture(), onNew = vi.fn(), preview = vi.fn(), onBusy = vi.fn();
    bindRangeSelection(f.root as unknown as HTMLElement, {
      plan: [], minuteAt: e => e.clientX, preview, onBusy, onNew,
    });
    f.touch("pointerdown", 1, 540);
    if (action !== "pan") vi.advanceTimersByTime(400);
    f.touch("pointermove", 1, 660);
    if (action === "pinch") f.touch("pointerdown", 2, 720);
    if (action === "escape") f.root.ownerDocument.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
    f.touch("pointerup", 1, 660);
    vi.advanceTimersByTime(500);
    expect(f.root.scrollLeft).toBe(action === "pan" ? 180 : 300);
    if (action === "hold") expect(onNew).toHaveBeenCalledExactlyOnceWith(540, 120);
    else expect(onNew).not.toHaveBeenCalled();
    if (action === "pan") expect(preview).not.toHaveBeenCalled();
    else {
      expect(onBusy.mock.calls).toEqual([[true], [false]]);
      expect(preview).toHaveBeenLastCalledWith();
    }
    f.dispose();
  });

  it("clamps scale and anchors the time under the gesture", () => {
    expect(clampZoom(0)).toBe(0.5); expect(clampZoom(10)).toBe(4); expect(clampZoom(NaN)).toBe(1);
    expect(zoomScroll(300, 150, 1, 2)).toBe(750);
    expect(zoomScroll(750, 150, 2, 1)).toBe(300);
  });
  it("handles trackpad pinch/modified wheel without intercepting normal scrolling", () => {
    const f = fixture();
    expect(f.wheel(false).defaultPrevented).toBe(false); expect(f.change).not.toHaveBeenCalled();
    expect(f.wheel(true).defaultPrevented).toBe(true);
    expect(f.change.mock.calls[0][0]).toBeCloseTo(Math.exp(0.5));
    f.dispose(); f.change.mockClear(); f.wheel(true); expect(f.change).not.toHaveBeenCalled();
  });
  it("uses two-finger distance and midpoint, cancelling task drags first", () => {
    vi.useFakeTimers(); const f = fixture(); const cancelled = vi.fn();
    f.root.ownerDocument.addEventListener("pointercancel", cancelled);
    f.touch("pointerdown", 1, 100); f.touch("pointerdown", 2, 200);
    expect(cancelled).toHaveBeenCalledTimes(2);
    const move = f.touch("pointermove", 2, 300);
    expect(move.defaultPrevented).toBe(true);
    expect(f.change).toHaveBeenLastCalledWith(2, { x: 200, y: 100 });
    f.touch("pointerup", 1, 100); f.touch("pointerup", 2, 300);
    const click = new Event("click", { cancelable: true }); f.root.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    vi.advanceTimersByTime(301);
    const nextClick = new Event("click", { cancelable: true }); f.root.dispatchEvent(nextClick);
    expect(nextClick.defaultPrevented).toBe(false); f.dispose();
  });
  it("pans blank space with one finger and clears the gesture on blur", () => {
    const f = fixture(); f.touch("pointerdown", 1, 100, 100); f.touch("pointermove", 1, 80, 70);
    expect(f.root.scrollLeft).toBe(320); expect(f.root.scrollTop).toBe(230);
    expect(f.change).not.toHaveBeenCalled();
    f.root.ownerDocument.defaultView.dispatchEvent(new Event("blur"));
    f.touch("pointermove", 1, 20, 10); expect(f.root.scrollLeft).toBe(320); f.dispose();
  });
});

it("pans a checklist inside a vertical block without moving the calendar", () => {
  const f = fixture();
  const children = new Surface(); children.scrollLeft = 0; children.scrollTop = 20;
  vi.spyOn(f.root, "closest").mockImplementation((selector) => selector.includes(".tasktime-children") ? children : f.root);
  f.touch("pointerdown", 1, 100, 100); f.touch("pointermove", 1, 100, 70);
  expect(children.scrollTop).toBe(50);
  expect(f.root.scrollTop).toBe(200);
  expect(f.change).not.toHaveBeenCalled();
  f.dispose();
});

it("validates stored zoom and keeps controls usable when local storage fails", () => {
  const app = { loadLocalStorage: vi.fn(), saveLocalStorage: vi.fn() };
  const host = app as never;
  app.loadLocalStorage.mockReturnValue("bad");
  expect(loadZoom(host, "day")).toBe(0.5);
  app.loadLocalStorage.mockReturnValue(NaN);
  expect(loadZoom(host, "week")).toBe(1);
  app.loadLocalStorage.mockReturnValue(9);
  expect(loadZoom(host, "day")).toBe(4);
  app.loadLocalStorage.mockImplementation(() => { throw new Error("Unavailable"); });
  app.saveLocalStorage.mockImplementation(() => { throw new Error("Unavailable"); });
  expect(loadZoom(host, "week")).toBe(1);
  expect(() => saveZoom(host, "day", 0.75)).not.toThrow();
});
