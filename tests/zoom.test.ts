import { periodSwipe } from "../src/ui/mobile";
import { armTimedTouch, HOLD_MS } from "../src/ui/calendar/touch-hold";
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
  ownerDocument = Object.assign(new EventTarget(), { defaultView: Object.assign(new EventTarget(), { setTimeout, clearTimeout, PointerEvent: Pointer }) });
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
describe("mobile navigation", () => {
  it("recognizes a quick horizontal swipe in either direction", () => {
    expect(periodSwipe(-60, 10, 150)).toBe(1);
    expect(periodSwipe(60, -10, 150)).toBe(-1);
    expect(periodSwipe(54, 0, 150)).toBe(0);
    expect(periodSwipe(60, 32, 150)).toBe(0);
    expect(periodSwipe(-60, 0, 700)).toBe(0);
  });

  it.each(["vertical", "horizontal", "overflow", "cancel"])("pages only a fitted vertical grid (%s)", mode => {
    const f = fixture(), click = vi.fn();
    Object.assign(f.root.ownerDocument, { body: { classList: { contains: () => true } } });
    Object.assign(f.root, {
      matches: () => mode !== "horizontal", scrollWidth: mode === "overflow" ? 480 : 320, clientWidth: 320,
      querySelector: (selector: string) => selector === ".tasktime-next-period" ? { click } : undefined,
    });
    f.touch("pointerdown", 1, 170);
    f.touch("pointermove", 1, 90);
    f.touch(mode === "cancel" ? "pointercancel" : "pointerup", 1, 80);
    expect(click).toHaveBeenCalledTimes(mode === "vertical" ? 1 : 0);
    f.dispose();
  });

  it.each(["tap", "pan", "hold"])("handles %s on occupied mobile time without stealing scroll", mode => {
    vi.useFakeTimers();
    const f = fixture(), remove = vi.fn(), toggle = vi.fn();
    const doc = f.root.ownerDocument;
    Object.assign(doc, { body: { classList: { contains: () => true },
      createDiv: () => ({ ownerDocument: doc, classList: { toggle: vi.fn() }, style: {}, offsetWidth: 120, offsetHeight: 36, remove }) } });
    Object.assign(f.root, { classList: { add: vi.fn(), remove: vi.fn(), toggle }, matches: () => true });
    const down = f.touch("pointerdown", 1, 80);
    const cancel = vi.fn((): void => { hold?.finish(); });
    const hold = armTimedTouch(f.root as unknown as HTMLElement, down as unknown as PointerEvent,
      "Move", { start: 540, duration: 60 }, "24h", cancel);
    if (mode === "hold") vi.advanceTimersByTime(HOLD_MS);
    if (mode !== "tap") f.touch("pointermove", 1, 80, 20);
    f.touch("pointerup", 1, 80, mode === "tap" ? 100 : 20);
    if (mode !== "pan") expect(hold?.finish()).toBe(mode === "hold");
    expect(cancel).toHaveBeenCalledTimes(mode === "pan" ? 1 : 0);
    expect(f.root.scrollTop).toBe(mode === "pan" ? 280 : 200);
    expect(toggle).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledTimes(mode === "hold" ? 1 : 0);
    f.dispose();
  });
});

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

it("keeps Day and Week zoom independent across desktop and mobile in one vault", () => {
  const values = new Map([["tasktime:zoom:day", 2]]);
  const app = { loadLocalStorage: (key: string) => values.get(key),
    saveLocalStorage: (key: string, value: number) => values.set(key, value) } as never;
  expect(loadZoom(app, "day", true)).toBe(0.5);
  saveZoom(app, "day", 0.75, true);
  saveZoom(app, "week", 3, false);
  saveZoom(app, "week", 1.25, true);
  expect(loadZoom(app, "day", false)).toBe(2);
  expect(loadZoom(app, "day", true)).toBe(0.75);
  expect(loadZoom(app, "week", false)).toBe(3);
  expect(loadZoom(app, "week", true)).toBe(1.25);
});
