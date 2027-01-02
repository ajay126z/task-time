import { expect, it, vi } from "vitest";
import { renderTaskTitle, taskTitleParts } from "../src/ui/task-links";

it("renders wiki links, aliases, headings and surrounding text without changing targets", () => {
  expect(taskTitleParts("Review [[Projects/Plan#Next steps|Project]] and [[Other]] today")).toEqual([
    { text: "Review " }, { text: "Project", target: "Projects/Plan#Next steps" },
    { text: " and " }, { text: "Other", target: "Other" }, { text: " today" },
  ]);
  expect(taskTitleParts("[[Note#^block]]")).toEqual([{ text: "Note#^block", target: "Note#^block" }]);
  expect(taskTitleParts("Plain <b>title</b> [[unfinished")).toEqual([{ text: "Plain <b>title</b> [[unfinished" }]);
  expect(taskTitleParts("[[|empty]]")).toEqual([{ text: "[[|empty]]" }]);
});

it("opens a link without bubbling into task edits, checkbox clicks or dragging", () => {
  const listeners: Record<string, (e: MouseEvent) => void> = {};
  const createEl = vi.fn((_tag, _options) => ({
    addEventListener: (event: string, listener: (e: MouseEvent) => void) => { listeners[event] = listener; },
  }));
  const parent = { createEl, appendText: vi.fn() };
  const open = vi.fn();
  renderTaskTitle(parent as unknown as HTMLElement, "See [[Note|Project]]", open);
  expect(parent.appendText).toHaveBeenCalledWith("See ");
  expect(createEl.mock.calls[0][1].text).toBe("Project");
  const event = { preventDefault: vi.fn(), stopPropagation: vi.fn(), metaKey: false, ctrlKey: true };
  listeners.pointerdown(event as unknown as MouseEvent);
  listeners.click(event as unknown as MouseEvent);
  expect(open).toHaveBeenCalledWith("Note", true);
  expect(event.preventDefault).toHaveBeenCalledOnce();
  expect(event.stopPropagation).toHaveBeenCalledTimes(2);
});

it("renders linked notices as safe text and opens the exact note separately from the entry", async () => {
  const { noticeText, readableTitle } = await import("../src/ui/task-links");
  const open = vi.fn();
  const text: string[] = [];
  let click: ((event: MouseEvent) => void) | undefined;
  const fragment = { createSpan: () => ({
    appendText: (value: string) => text.push(value),
    createEl: (_tag: string, options: { text: string }) => {
      text.push(options.text);
      return { addEventListener: (kind: string, handler: (event: MouseEvent) => void) => {
        if (kind === "click") click = handler;
      } };
    },
  }) };
  vi.stubGlobal("createFragment", () => fragment);
  try {
    const message = "Starting · Read [[Folder/Note#Book|Chapter]] · 10:00 – 10:30";
    expect(noticeText(message, open)).toBe(fragment);
    expect(text.join("")).toBe("Starting · Read Chapter · 10:00 – 10:30");
    expect(readableTitle(message)).toBe(text.join(""));
    const event = { preventDefault: vi.fn(), stopPropagation: vi.fn(), ctrlKey: false };
    click!(event as unknown as MouseEvent);
    expect(event.stopPropagation).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledWith("Folder/Note#Book", false);
    expect(noticeText("Task added", open)).toBe("Task added");
  } finally { vi.unstubAllGlobals(); }
});
