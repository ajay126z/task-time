import { expect, it, vi } from "vitest";
import { scrollDragPane } from "../src/ui/calendar/edge-scroll";
import { touchPan } from "../src/ui/calendar/touch-pan";

function fixture(reduced = false) {
  let frame: FrameRequestCallback | undefined;
  const win = {
    requestAnimationFrame(callback: FrameRequestCallback) { frame = callback; return 1; },
    cancelAnimationFrame() { frame = undefined; },
    matchMedia: () => ({ matches: reduced }),
  };
  const pane = {
    isConnected: true, ownerDocument: { defaultView: win },
    scrollTop: 200, scrollLeft: 200, scrollHeight: 800, scrollWidth: 800,
    clientHeight: 300, clientWidth: 300,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 300, bottom: 300, width: 300 }),
  } as unknown as HTMLElement;
  return { pane, tick(time: number) { const run = frame; frame = undefined; run?.(time); } };
}
const point = (clientX: number, clientY: number, timeStamp: number) =>
  ({ clientX, clientY, timeStamp } as PointerEvent);

it("nudges near the edge, accelerates at the rim and respects the resize axis", () => {
  const { pane } = fixture();
  expect(scrollDragPane(pane, 265, 150)).toBe(true);
  const nudge = pane.scrollTop - 200;
  expect(nudge).toBeGreaterThan(0);
  expect(nudge).toBeLessThan(10);
  scrollDragPane(pane, 298, 298, 10, "y");
  expect(pane.scrollTop).toBe(210 + nudge);
  expect(pane.scrollLeft).toBe(200);
  scrollDragPane(pane, 2, 2, 10, "x");
  expect(pane.scrollLeft).toBe(190);
  expect(pane.scrollTop).toBe(210 + nudge);
  expect(scrollDragPane(pane, 301, 298)).toBe(false);
});

it("measures sticky Week controls and leaves their hit areas stationary", () => {
  const { pane } = fixture();
  const heading = { getBoundingClientRect: () => ({bottom: 54}),
    querySelector: () => ({ getBoundingClientRect: () => ({right: 130}) }) };
  Object.assign(pane, { classList: { contains: (name: string) => name === "tasktime-week-horizontal" },
    querySelector: () => heading });
  expect(scrollDragPane(pane, 53, 298)).toBe(false);
  expect(scrollDragPane(pane, 298, 120)).toBe(false);
  expect(scrollDragPane(pane, 56, 132)).toBe(true);
  expect([pane.scrollLeft, pane.scrollTop]).toEqual([190,190]);
});

it("locks a mostly vertical flick, coasts briefly and stops on interruption", () => {
  const { pane, tick } = fixture();
  const pan = touchPan(pane, point(100, 200, 0), true);
  pan.move(point(93, 150, 30));
  expect([pane.scrollLeft, pane.scrollTop]).toEqual([200, 250]);
  const stop = pan.glide(point(93, 150, 40));
  tick(50);
  expect(pane.scrollTop).toBeGreaterThan(250);
  const stopped = pane.scrollTop;
  stop?.();
  tick(70);
  expect(pane.scrollTop).toBe(stopped);
});

it.each(["reduced", "pause", "desktop"])("skips momentum on %s", mode => {
  const { pane } = fixture(mode === "reduced");
  const pan = touchPan(pane, point(100, 200, 0), mode !== "desktop");
  pan.move(point(50, 150, 30));
  expect(pan.glide(point(50, 150, mode === "pause" ? 130 : 45))).toBeUndefined();
});

it("routes vertical swipes over a fitted dial to its scrolling parent", () => {
  const { pane } = fixture(), parent = fixture().pane;
  Object.assign(pane, { scrollHeight: 300, matches: () => true, closest: vi.fn(() => parent) });
  const pan = touchPan(pane, point(100, 200, 0), true);
  pan.move(point(100, 150, 30));
  expect(parent.scrollTop).toBe(250);
  expect(pane.scrollTop).toBe(200);
});
