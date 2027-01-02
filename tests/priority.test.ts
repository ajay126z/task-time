import { afterEach, beforeEach, expect, it, vi } from "vitest";
const ui = vi.hoisted(() => ({ names: [] as string[] }));
vi.mock("obsidian", () => {
  class Element {
    style = {}; setText() {} addClass() {} toggle() {} empty() {} createEl() { return new Element(); } createDiv() { return new Element(); } addEventListener() {}
  }
  class Control {
    inputEl = { focus() {} }; setPlaceholder() { return this; } setValue() { return this; }
    onChange() { return this; } addOption() { return this; } setButtonText() { return this; }
    setDisabled() { return this; }
    setDestructive() { return this; } setCta() { return this; } onClick() { return this; }
  }
  return { Scope: class { register() {} }, Modal: class { contentEl = new Element(); close() {} }, Notice: vi.fn(), Setting: class {
    settingEl = new Element();
    setName(name: string) { ui.names.push(name); return this; } setDesc() { return this; }
    addText(fn: (control: Control) => void) { fn(new Control()); return this; }
    addDropdown(fn: (control: Control) => void) { fn(new Control()); return this; }
    addToggle(fn: (control: Control) => void) { fn(new Control()); return this; }
    addButton(fn: (control: Control) => void) { fn(new Control()); return this; }
  } };
});
vi.mock("../src/ui/nested-editor", () => ({ NestedEditor: class { destroy() {} } }));
vi.mock("../src/ui/note-link-suggest", () => ({ NoteLinkSuggest: class { refreshLabel() {} destroy() {} } }));
import { ActivityModal } from "../src/ui/modal";
import { configuration } from "../src/core/config";
import { withPriority, DEFAULT_PRIORITY_TAGS, displayTaskName, effectivePriorityTags, priorityFromTitle } from "../src/domain/priority";
beforeEach(() => { ui.names.length = 0; vi.stubGlobal("window", { setTimeout: vi.fn() }); });
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
it("defaults priorities off and persists explicit opt-in without losing tag mappings", () => {
  for (const raw of [null, {}, { prioritiesEnabled: false }, { prioritiesEnabled: "true" }]) expect(configuration(raw).prioritiesEnabled).toBe(false);
  const enabled = configuration({ prioritiesEnabled: true, priorityTags: { high: "#urgent", medium: "#normal", low: "#later" } });
  expect(configuration(JSON.parse(JSON.stringify(enabled)))).toEqual(enabled);
  const disabled = configuration({ ...enabled, prioritiesEnabled: false });
  expect(disabled.priorityTags).toEqual(enabled.priorityTags);
  expect(priorityFromTitle("Work #urgent", effectivePriorityTags(disabled))).toBeUndefined();
  expect(displayTaskName("Work #urgent", effectivePriorityTags(disabled))).toBe("Work #urgent");
  expect(priorityFromTitle("Work #urgent", effectivePriorityTags(enabled))).toBe("high");
});
it.each([[false, false], [false, true], [true, false], [true, true]])(
  "shows the selector only when enabled=%s in weekly=%s dialogs, preserving tags on save", async (enabled, weekly) => {
    const save = vi.fn(async (..._args: unknown[]) => true);
    const plugin = { data: configuration({ prioritiesEnabled: enabled }), getPlan: () => [], saveWeeklyTask: save, saveActivityEdit: save };
    const task = { id: "t", name: "Work #priority/high #project", start: 0, duration: 0, allDay: true,
      raw: ["- [ ] Work #priority/high #project", "  - [ ] Child"] };
    const modal = new ActivityModal({} as never, plugin as never, "2026-12-07", task, undefined, undefined, undefined, weekly);
    modal.onOpen();
    expect(ui.names.includes("Priority")).toBe(enabled);
    await (modal as unknown as { save(): Promise<void> }).save();
    const saved = save.mock.calls[0][weekly ? 1 : 2];
    expect(saved).toMatchObject({ name: task.name, raw: task.raw });
    expect(save.mock.calls[0]).toHaveLength(weekly ? 2 : 3);
  });

it.each([["🔺", "highest"], ["⏫", "high"], ["🔼", "medium"], ["🔽", "low"], ["⏬", "lowest"], ["⏬️", "lowest"]])(
  "reads %s as %s without changing other Tasks metadata", (marker, level) => {
    const name = "Prepare [[Project Note]] " + marker + " 📅 2030-01-01 #work ^id";
    expect(priorityFromTitle(name, DEFAULT_PRIORITY_TAGS)).toBe(level);
    expect(displayTaskName(name, DEFAULT_PRIORITY_TAGS)).toBe("Prepare [[Project Note]] 📅 2030-01-01 #work ^id");
    expect(displayTaskName(name, DEFAULT_PRIORITY_TAGS, true)).toBe(name);
    const off = effectivePriorityTags(configuration(null));
    expect(displayTaskName(name, off)).toBe(name);
    expect(priorityFromTitle(name, off)).toBeUndefined();
    expect(withPriority(name, "low", DEFAULT_PRIORITY_TAGS)).toBe("Prepare [[Project Note]] 📅 2030-01-01 #work #priority/low ^id");
  });

it("prefers emoji and changes only explicit priority markers", () => {
  const name = "Review [[Plan ⏫ now]] #priority/high 🔽 #work";
  expect(priorityFromTitle(name, DEFAULT_PRIORITY_TAGS)).toBe("low");
  expect(withPriority(name, "", DEFAULT_PRIORITY_TAGS)).toBe("Review [[Plan ⏫ now]] #work");
  expect(withPriority(name, "🔼", DEFAULT_PRIORITY_TAGS)).toBe("Review [[Plan ⏫ now]] #work 🔼");
  expect(priorityFromTitle("Plan 🔺extra", DEFAULT_PRIORITY_TAGS)).toBeUndefined();
  expect(priorityFromTitle("Plan ⏫", { high: "", medium: "", low: "" })).toBe("high");
});

it("hides tags in compact titles without damaging links, code or issue numbers", () => {
  const raw = "Plan #work/team [[Project#Notes]] `#demo` #42 #urgent";
  const colors = [{ tag: "#work/team", color: "#123456", name: "Team" }];
  expect(displayTaskName(raw, undefined, false, colors, false)).toBe("Plan [[Project#Notes]] `#demo` #42");
  expect(displayTaskName(raw, undefined, true, colors)).toContain("Team");
  expect(displayTaskName("#work/team", undefined, true, colors, false)).toBe("Event");
});
