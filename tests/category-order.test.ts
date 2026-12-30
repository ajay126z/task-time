import { expect, it, vi } from "vitest";
import { orderHandle } from "../src/ui/category-order";

vi.mock("obsidian", () => ({ setIcon: vi.fn() }));

it("commits a grip drag only on release over a sibling and clears drop feedback", () => {
  const grip = { setPointerCapture: vi.fn(), focus: vi.fn() } as unknown as HTMLButtonElement;
  const host = { createEl: () => grip } as unknown as HTMLElement;
  const peer = () => ({ addClass: vi.fn(), removeClass: vi.fn(), contains: (el: object): boolean => el === target });
  const target = peer();
  let hit: object = target;
  const row = { ...peer(), contains: () => false, parentElement: { contains: () => true }, ownerDocument: { elementFromPoint: () => hit } };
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
