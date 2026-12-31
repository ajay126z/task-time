import { expect, it, vi } from "vitest";
import { orderHandle } from "../src/ui/category-order";

vi.mock("obsidian", () => ({ setIcon: vi.fn() }));

function mockGrip() {
  return Object.assign(new EventTarget(), { setPointerCapture: vi.fn(), focus: vi.fn() }) as unknown as HTMLButtonElement;
}

it("keeps grip taps available but prevents native touch scrolling on drag", () => {
  const grip = mockGrip();
  const host = { createEl: () => grip } as unknown as HTMLElement;
  orderHandle(host, host, () => [host], vi.fn());
  expect(grip.dispatchEvent(new Event("touchstart", { cancelable: true }))).toBe(true);
  expect(grip.dispatchEvent(new Event("touchmove", { cancelable: true }))).toBe(false);
});

it("commits a grip drag only on release over a sibling and clears drop feedback", () => {
  const grip = mockGrip();
  const host = { createEl: () => grip } as unknown as HTMLElement;
  const peer = () => ({ addClass: vi.fn(), removeClass: vi.fn(), contains: (el: object): boolean => el === target });
  const target = peer();
  let hit: object = target;
  const row = { ...peer(), contains: () => false, parentElement: { contains: () => true }, ownerDocument: { addEventListener: vi.fn(), removeEventListener: vi.fn(), elementFromPoint: () => hit } };
  const rows = [row, { ...peer(), contains: () => false }, target] as unknown as HTMLElement[];
  const move = vi.fn();
  orderHandle(host, rows[0], () => rows, move);
  const point = (type: string, clientY: number) => ({ type, clientY, isPrimary: true, button: 0, pointerId: 3 }) as PointerEvent;
  const drag = () => {
    grip.onpointerdown!(point("pointerdown", 5));
    grip.onpointermove!(point("pointermove", 105));
  };
  drag();
  expect(target.addClass).toHaveBeenCalledWith("is-drop-after");
  grip.onpointercancel!(point("pointercancel", 105));
  expect(target.removeClass).toHaveBeenCalled();
  hit = {};
  drag();
  grip.onpointerup!(point("pointerup", 105));
  expect(move).not.toHaveBeenCalled();
  hit = target;
  drag();
  grip.onpointerup!(point("pointerup", 105));
  expect(move).toHaveBeenCalledExactlyOnceWith(2);
});

it("continues scrolling a mobile reorder near an edge until cancellation", () => {
  let tick: FrameRequestCallback | undefined;
  const win = {
    getComputedStyle: () => ({ overflowY: "auto" }),
    requestAnimationFrame: (callback: FrameRequestCallback) => { tick = callback; return 1; },
    cancelAnimationFrame: () => { tick = undefined; },
  };
  const pane = { scrollTop: 0, scrollHeight: 900, clientHeight: 320, contains: () => true,
    getBoundingClientRect: () => ({ top: 0, left: 0, bottom: 320, right: 320 }) };
  const ownerDocument = { addEventListener: vi.fn(), removeEventListener: vi.fn(), defaultView: win, body: { classList: { contains: (name: string) => name === "is-mobile" } },
    elementFromPoint: () => null };
  const grip = mockGrip();
  const row = { ownerDocument, isConnected: true, parentElement: pane, createEl: () => grip,
    addClass: vi.fn(), removeClass: vi.fn() } as unknown as HTMLElement;
  Object.assign(grip, { isConnected: true });
  const move = vi.fn();
  orderHandle(row, row, () => [row], move);
  const point = (type: string, clientY: number) => ({ type, clientX: 10, clientY, isPrimary: true, button: 0, pointerId: 1 }) as PointerEvent;
  grip.onpointerdown!(point("pointerdown", 60));
  grip.onpointermove!(point("pointermove", 310));
  tick!(0);
  tick!(16);
  expect(pane.scrollTop).toBeGreaterThan(6);
  grip.onpointercancel!(point("pointercancel", 310));
  expect(tick).toBeUndefined();
  expect(move).not.toHaveBeenCalled();
});

it("previews a nested drop, cancels on Escape and commits only the next confirmed move", () => {
  const grip = mockGrip();
  const hint = { setText: vi.fn(), style: {}, offsetWidth: 45, offsetHeight: 15, remove: vi.fn() };
  const doc = Object.assign(new EventTarget(), { body: { createDiv: () => hint }, elementFromPoint: () => ({}) });
  const row = { ownerDocument: doc, parentElement: { contains: () => true }, createEl: () => grip,
    addClass: vi.fn(), removeClass: vi.fn() } as unknown as HTMLElement;
  const commit = vi.fn(), move = vi.fn();
  orderHandle(row, row, () => [row], move, { menu: vi.fn(),
    locate: () => ({ target: row, marker: "is-drop-inside", hint: "Nest under Work", commit }) });
  const point = (type: string, clientX: number) => ({ type, clientX, clientY: 80, isPrimary: true, button: 0, pointerId: 2 }) as PointerEvent;
  const start = () => {
    grip.onpointerdown!(point("pointerdown", 120));
    grip.onpointermove!(point("pointermove", 10));
  };
  start();
  expect(hint.setText).toHaveBeenCalledWith("Nest under Work");
  doc.dispatchEvent(Object.assign(new Event("keydown"), { key: "Escape" }));
  expect(commit).not.toHaveBeenCalled();
  expect(hint.remove).toHaveBeenCalled();
  start();
  grip.onpointerup!(point("pointerup", 10));
  expect(commit).toHaveBeenCalledTimes(1);
  expect(move).not.toHaveBeenCalled();
});
