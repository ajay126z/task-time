import { expect, it, vi } from "vitest";
import { bindTaskContext } from "../src/ui/task-actions";
import { displayTaskName, DEFAULT_PRIORITY_TAGS } from "../src/domain/priority";
it("opens task actions through right-click and keyboard with the correct anchor", () => {
  const listeners = new Map<string, (event: any) => void>();
  const element = { addEventListener: (name: string, fn: (event: any) => void) => listeners.set(name, fn), getBoundingClientRect: () => ({ left: 20, bottom: 60 }) };
  const open = vi.fn(); bindTaskContext(element as unknown as Element, open);
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn(), clientX: 10, clientY: 30 };
  listeners.get("contextmenu")!(event); expect(open).toHaveBeenLastCalledWith({ x: 10, y: 30 });
  listeners.get("keydown")!({ ...event, key: "F10", shiftKey: true });
  expect(open).toHaveBeenLastCalledWith({ x: 20, y: 60 });
  expect(event.preventDefault).toHaveBeenCalledTimes(2);
});
it("removes configured priority tags only from display labels", () => {
  expect(displayTaskName("Review #priority/high #project/design", DEFAULT_PRIORITY_TAGS)).toBe("Review #project/design");
  expect(displayTaskName("Review #priority/high/sub", DEFAULT_PRIORITY_TAGS)).toBe("Review #priority/high/sub");
  expect(displayTaskName("#priority/high", DEFAULT_PRIORITY_TAGS)).toBe("#priority/high");
});
