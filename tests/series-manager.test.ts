import { expect, it, vi } from "vitest";
import { SeriesManager } from "../src/ui/series-manager";
import { parseRepeatRules } from "../src/notes/repeat-rules";

const buttons = vi.hoisted(() => new Map<string, () => void>());
vi.mock("obsidian", () => ({
  Modal: class { close() {} },
  Notice: vi.fn(),
  Setting: class {
    setName() { return this; }
    setDesc() { return this; }
    setHeading() { return this; }
    addText(build: (t: unknown) => void) {
      build({ inputEl: {}, setValue() { return this; }, onChange() {} });
      return this;
    }
    addButton(build: (b: unknown) => void) {
      build({ setButtonText: (name: string) => ({ onClick: (fn: () => void) => buttons.set(name, fn) }) });
      return this;
    }
  }
}));

it("shows one manager card for a split series with actions on the original exception IDs", async () => {
  const text = ["```tasktime-repeat", "id: old", "frequency: daily", "start: 2026-12-01", "stop: 2026-12-03",
    "saved: 2026-12-06->2026-12-07", "skipped: 2026-12-05", "", "- [ ] Earlier", "```",
    "```tasktime-repeat", "id: new", "previous: old", "frequency: daily", "start: 2026-12-03", "", "- [ ] Now", "```"].join("\n");
  const snapshot = { text, path: "Rules.md", rules: parseRepeatRules(text) };
  const plugin = { app: {}, data: {}, manageDate: vi.fn(async () => true), manageRepeats: vi.fn(),
    editException: vi.fn(), editSeries: vi.fn(), openDailyNote: vi.fn() };
  const manager = new SeriesManager(plugin as never, snapshot);
  const details = { open: true, childElementCount: 1, ontoggle: () => {}, createEl() {}, createDiv() {} };
  const card = { createEl: (name: string) => name === "details" ? details : {}, createDiv() {} };
  const root = { addClass() {}, empty() {}, createDiv: vi.fn(() => card) };
  Object.assign(manager, { contentEl: root });
  manager.onOpen();
  expect(root.createDiv).toHaveBeenCalledOnce();
  details.ontoggle();
  buttons.get("Edit entry")!();
  expect(plugin.editException).toHaveBeenCalledWith(snapshot, "old", "2026-12-06", "2026-12-07");
  buttons.get("Open note")!();
  expect(plugin.openDailyNote).toHaveBeenCalledWith("2026-12-07");
  buttons.get("Restore")!();
  await Promise.resolve();
  expect(plugin.manageDate).toHaveBeenCalledWith({ snapshot, rule: snapshot.rules[0], date: "2026-12-05" }, "undo");
  buttons.get("Edit from here")!();
  expect(plugin.editSeries).toHaveBeenCalledWith(expect.objectContaining({ rule: snapshot.rules[1] }));
});
