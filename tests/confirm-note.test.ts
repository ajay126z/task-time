import { expect, it, vi } from "vitest";
import type { App } from "obsidian";
const ui = vi.hoisted(() => ({ buttons: [] as { label: string; click?: () => void }[], messages: [] as string[], close: () => {} }));
vi.mock("obsidian", () => ({
  Modal: class {
    contentEl = { addClass() {}, createEl: (_tag: string, options: { text: string }) => ui.messages.push(options.text), empty: () => {} };
    open() { ui.close = () => this.close(); this.onOpen(); }
    close() { this.onClose(); }
    onOpen() {}
    onClose() {}
  },
  Setting: class {
    addButton(build: (button: unknown) => void) {
      const item = { label: "", click: undefined as (() => void) | undefined };
      const button = { setButtonText: (text: string) => { item.label = text; return button; }, setCta: () => button, onClick: (click: () => void) => { item.click = click; return button; } };
      ui.buttons.push(item); build(button); return this;
    }
  },
}));
import { confirmAction } from "../src/ui/confirm-action";
import { confirmDailyNoteCreation } from "../src/ui/confirm-note";
it.each(["Cancel", "dismiss", "Create note and continue"])("resolves creation confirmation on %s", async (action) => {
  ui.buttons.length = 0; ui.messages.length = 0;
  const result = confirmDailyNoteCreation({} as App, "2026-12-05", "Personal");
  expect(ui.messages.join(" ")).toContain("2026-12-05");
  expect(ui.messages.join(" ")).toContain("Personal");
  if (action === "dismiss") ui.close();
  else ui.buttons.find((button) => button.label === action)!.click!();
  expect(await result).toBe(action === "Create note and continue");
});

it.each(["Cancel", "dismiss", "Delete"])("resolves task deletion confirmation on %s", async action => {
  ui.buttons.length = 0; ui.messages.length = 0;
  const result = confirmAction({} as App, "Delete task?", "Delete the task and its nested items?");
  expect(ui.messages.join(" ")).toContain("nested items");
  if (action === "dismiss") ui.close();
  else ui.buttons.find(button => button.label === action)!.click!();
  expect(await result).toBe(action === "Delete");
});
