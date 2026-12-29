import { expect, it, vi } from "vitest";
import { type AllDayDrag, scrollDragPane, bindAllDaySource, bindAllDayTarget, bindAllDayTimeTarget, cancelAllDayDrag } from "../src/ui/calendar/all-day-drag";
class Events {
  listeners = new Map<string, Set<(event: any) => void>>();
  addEventListener(type: string, fn: (event: any) => void) { if (!this.listeners.has(type)) this.listeners.set(type, new Set()); this.listeners.get(type)!.add(fn); }
  removeEventListener(type: string, fn: (event: any) => void) { this.listeners.get(type)?.delete(fn); }
  fire(type: string, event: any) { for (const fn of [...this.listeners.get(type) ?? []]) fn(event); }
}
class Node extends Events {
  parentElement: Node | null = null;
  style: Record<string, string> = {};
  textContent = "";
  classes = new Set<string>();
  classList = { add: (name: string) => this.classes.add(name), remove: (name: string) => this.classes.delete(name) };
  constructor(public ownerDocument: Doc) { super(); }
  setPointerCapture() {} releasePointerCapture() {} remove() {}
  createDiv() { return new Node(this.ownerDocument); }
  contains(node: Node) { return node === this; }
}
class Doc extends Events {
  defaultView = new Events(); body = new Node(this); target: Node | null = null;
  elementFromPoint() { return this.target; }
}
const task = { date: "2026-12-05", id: "all-day", name: "Untimed" };
function fixture(preserveTime = false, reschedule?: AllDayDrag["reschedule"]) {
  const doc = new Doc(), handle = new Node(doc), target = new Node(doc);
  const busy = vi.fn(); bindAllDaySource(handle as unknown as HTMLElement, preserveTime ? { ...task, preserveTime: true, reschedule } : task, busy);
  doc.target = target;
  const event = (x: number, pointerId = 1) => ({ button: 0, pointerId, clientX: x, clientY: 0, preventDefault() {}, stopPropagation() {} });
  const down = () => handle.fire("pointerdown", event(0));
  const move = (x = 550, id = 1) => doc.fire("pointermove", event(x, id));
  const up = (x = 550, id = 1) => doc.fire("pointerup", event(x, id));
  return { doc, handle, target, busy, event, down, move, up };
}
it("moves to an all-day target without assigning a time", async () => {
  const f = fixture(), drop = vi.fn(async () => true);
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-06" }), drop);
  f.down(); f.move(); f.up(); await Promise.resolve();
  expect(drop).toHaveBeenCalledWith(task, { date: "2026-12-06" });
  expect(f.busy.mock.calls).toEqual([[true], [false]]);
  expect([...f.doc.listeners.values()].every((set) => !set.size)).toBe(true);
});
it("converts a free time drop to a bounded slot and rejects occupied or invalid points", async () => {
  const f = fixture(), drop = vi.fn(async () => true);
  bindAllDayTimeTarget(f.target as unknown as Element, [{ id: "busy", name: "Busy", start: 600, duration: 60 }], (point) => point.clientX, drop);
  f.down(); f.move(1430); f.up(1430); await Promise.resolve();
  expect(drop).toHaveBeenCalledWith(task.date, task.id, { start: 1430, duration: 10 });
  drop.mockClear();
  for (const x of [630, -20, 1440, NaN]) { f.down(); f.move(x); f.up(x); await Promise.resolve(); }
  expect(drop).not.toHaveBeenCalled();
});
it.each(["escape", "cancel", "blur", "outside", "close"])("cancels %s without committing", async (reason) => {
  const f = fixture(), drop = vi.fn(async () => true);
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-06" }), drop);
  f.down(); f.move();
  if (reason === "escape") f.doc.fire("keydown", { key: "Escape", preventDefault() {} });
  else if (reason === "cancel") f.doc.fire("pointercancel", f.event(550));
  else if (reason === "blur") f.doc.defaultView.fire("blur", {});
  else if (reason === "close") cancelAllDayDrag(f.handle as unknown as HTMLElement);
  else { f.doc.target = null; f.up(); }
  await Promise.resolve();
  expect(drop).not.toHaveBeenCalled(); expect(f.busy).toHaveBeenLastCalledWith(false);
});
it("ignores another pointer and treats a click as no drag", async () => {
  const f = fixture(), drop = vi.fn(async () => true);
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-06" }), drop);
  f.down(); f.up(0); await Promise.resolve(); expect(drop).not.toHaveBeenCalled();
  f.down(); f.move(550, 2); f.up(550, 2); expect(drop).not.toHaveBeenCalled();
  f.move(); f.up(); await Promise.resolve(); expect(drop).toHaveBeenCalledOnce();
});

it("updates the time preview while moving and clears it on invalid slots, leaving, and drop", () => {
  const f = fixture(), preview = vi.fn(), drop = vi.fn(async () => true);
  bindAllDayTimeTarget(f.target as unknown as Element, [{ id: "busy", name: "Busy", start: 600, duration: 60 }],
    point => point.clientX, drop, "2026-12-06", preview);
  f.down(); f.move(540);
  expect(preview).toHaveBeenLastCalledWith({ start: 540, duration: 30 });
  f.move(560); expect(preview).toHaveBeenLastCalledWith({ start: 560, duration: 30 });
  f.move(630); expect(preview).toHaveBeenLastCalledWith(null);
  f.move(540); f.doc.target = null; f.move(550);
  expect(preview).toHaveBeenLastCalledWith(null);
  f.doc.target = f.target; f.move(570); f.up(570);
  expect(preview).toHaveBeenLastCalledWith(null);
  expect(drop).toHaveBeenCalledWith(task.date, task.id, { start: 570, duration: 30 });
});
it.each(["escape", "cancel", "blur", "close"])("clears the time preview on %s", reason => {
  const f = fixture(), preview = vi.fn(), drop = vi.fn(async () => true);
  bindAllDayTimeTarget(f.target as unknown as Element, [], point => point.clientX, drop, "", preview);
  f.down(); f.move();
  if (reason === "escape") f.doc.fire("keydown", { key: "Escape", preventDefault() {} });
  else if (reason === "cancel") f.doc.fire("pointercancel", f.event(550));
  else if (reason === "blur") f.doc.defaultView.fire("blur", {});
  else cancelAllDayDrag(f.handle as unknown as HTMLElement);
  expect(preview).toHaveBeenLastCalledWith(null);
  expect(drop).not.toHaveBeenCalled();
});

it("drags timed month tasks only onto date-preserving targets and suppresses the trailing click", async () => {
  const f = fixture(true), drop = vi.fn(async () => true);
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-22", preserveTime: true }), drop);
  f.down(); f.move(); f.up(); await Promise.resolve();
  expect(drop).toHaveBeenCalledWith({ ...task, preserveTime: true }, { date: "2026-12-22", preserveTime: true });
  const preventDefault = vi.fn(), stopPropagation = vi.fn();
  f.handle.fire("click", { preventDefault, stopPropagation });
  expect(preventDefault).toHaveBeenCalled(); expect(stopPropagation).toHaveBeenCalled();
  drop.mockClear();
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-22" }), drop);
  f.down(); f.move(); f.up(); await Promise.resolve();
  expect(drop).not.toHaveBeenCalled();
});

it("allows timed Month sources onto explicit all-day conversion targets", async () => {
  const f = fixture(true), drop = vi.fn(async () => true);
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-22", convertToAllDay: true }), drop);
  f.down(); f.move(); f.up(); await Promise.resolve();
  expect(drop).toHaveBeenCalledWith({ ...task, preserveTime: true }, { date: "2026-12-22", convertToAllDay: true });
});

it("scrolls an overflowing pane at its edges without scrolling in the middle", () => {
  const pane = { scrollHeight: 800, clientHeight: 200, scrollTop: 100, parentElement: null,
    getBoundingClientRect: () => ({ top: 100, bottom: 300, height: 200 }) };
  expect(scrollDragPane(pane as unknown as Element, 290)).toBe(true); expect(pane.scrollTop).toBe(110);
  expect(scrollDragPane(pane as unknown as Element, 110)).toBe(true); expect(pane.scrollTop).toBe(100);
  expect(scrollDragPane(pane as unknown as Element, 200)).toBe(false);
  pane.scrollTop = 600; expect(scrollDragPane(pane as unknown as Element, 290)).toBe(false);
});
it("updates targets during stationary edge scrolling and stops animation on cancel", () => {
  const f = fixture(), drop = vi.fn(async () => true), preview = vi.fn();
  let callback: (() => void) | undefined;
  const request = vi.fn((fn: () => void) => { callback = fn; return 1; }), cancel = vi.fn();
  Object.assign(f.doc.defaultView, { requestAnimationFrame: request, cancelAnimationFrame: cancel });
  Object.assign(f.target, { scrollTop: 10, scrollHeight: 500, clientHeight: 100,
    getBoundingClientRect: () => ({ top: -90, bottom: 10, height: 100 }) });
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-06" }), drop, preview);
  f.down(); f.move(); callback!();
  expect((f.target as any).scrollTop).toBe(20); expect(preview).toHaveBeenCalledTimes(2);
  cancelAllDayDrag(f.handle as unknown as HTMLElement);
  expect(cancel).toHaveBeenCalledWith(1); expect(drop).not.toHaveBeenCalled();
});

it("scrolls horizontally and vertically together without escaping the calendar", () => {
  const pane = { scrollWidth: 800, clientWidth: 200, scrollLeft: 100,
    scrollHeight: 600, clientHeight: 200, scrollTop: 100, parentElement: null,
    getBoundingClientRect: () => ({ left: 10, right: 210, width: 200, top: 10, bottom: 210 }) };
  const node = pane as unknown as Element;
  expect(scrollDragPane(node, 200, 200)).toBe(true);
  expect([pane.scrollTop, pane.scrollLeft]).toEqual([110, 110]);
  expect(scrollDragPane(node, 15, 15)).toBe(true);
  expect([pane.scrollTop, pane.scrollLeft]).toEqual([100, 100]);
  expect(scrollDragPane(node, 15, 220)).toBe(false);
  expect(scrollDragPane(node, 110, 110)).toBe(false);
});

it("cancels list drags on a second finger without writing", () => {
  const f = fixture(), drop = vi.fn(async () => true);
  bindAllDayTarget(f.target as unknown as Element, () => ({ date: "2026-12-06" }), drop);
  f.down(); f.move();
  f.doc.fire("pointerdown", { pointerType: "touch", pointerId: 2 });
  f.up();
  expect(drop).not.toHaveBeenCalled();
  expect(f.busy.mock.calls).toEqual([[true], [false]]);
});

it("moves scheduled panel entries only when the whole duration fits", async () => {
  const move = vi.fn(async () => true), drop = vi.fn(async () => true);
  const f = fixture(true, { duration: 60, move });
  const plan = [{ id: task.id, name: "Other day", start: 600, duration: 60 }];
  bindAllDayTimeTarget(f.target as unknown as Element, plan, point => point.clientX, drop, "2026-12-06");
  for (const x of [560, 610, 1420, 540]) {
    f.down(); f.move(x); f.up(x); await Promise.resolve();
  }
  expect(move.mock.calls).toEqual([["2026-12-06", 540]]);
  expect(drop).not.toHaveBeenCalled();
});
