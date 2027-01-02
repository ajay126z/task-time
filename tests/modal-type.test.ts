import { afterEach, expect, it, vi } from "vitest";
import { configuration } from "../src/core/config";
import { categoryShortcuts, editorCategoryTitle } from "../src/ui/editor-categories";
import { ActivityModal } from "../src/ui/modal";

const categoryControls = new Map<string, { value?: string; onclick?: () => void }>();
function editorNode() {
  return {
    addClass() {}, removeClass() {}, empty() {}, remove() {}, setAttribute() {}, setText() {}, toggle() {},
    style: { setProperty() {} }, querySelector() { return null; }, addEventListener() {},
    createDiv: editorNode, createSpan: editorNode, toggleClass() {}, focus() {}, scrollIntoView() {},
    createEl(tag: string, options?: { cls?: string; attr?: { title?: string } }): object {
      const node = editorNode();
      if (tag === "button") categoryControls.set(options?.cls ?? options?.attr?.title ?? "", node);
      return node;
    },
    value: "",
  };
}

const rows = vi.hoisted(() => new Map<string, {
  visible: boolean; desc: string; value: unknown; change(value: string): void;
}>());
vi.mock("obsidian", () => ({
  Modal: class { close() {} },
  Scope: class { register() {} },
  Notice: vi.fn(),
  setIcon: vi.fn(),
  Setting: class {
    visible = true;
    desc = "";
    value: unknown;
    change = (_value: string) => {};
    inputEl = {};
    controlEl = editorNode();
    setDisabled() { return this; }
    settingEl = { style: {}, addClass() {}, toggle: (visible: boolean) => { this.visible = visible; } };
    setName(name: string) { rows.set(name, this); return this; }
    setDesc(desc: string) { this.desc = desc; return this; }
    setValue(value: unknown) { this.value = value; return this; }
    onChange(fn: typeof this.change) { this.change = fn; return this; }
    addText(build: (control: this) => void) { build(this); return this; }
    addButton = this.addText;
    addToggle = this.addText;
    addDropdown = this.addText;
    setPlaceholder() { return this; }
    addOption() { return this; }
    setButtonText() { return this; }
    setCta() { return this; }
    setDestructive() { return this; }
    onClick() { return this; }
  },
}));
vi.mock("../src/ui/note-link-suggest", () => ({ NoteLinkSuggest: class { refreshLabel() {} } }));
vi.mock("../src/ui/nested-editor", () => ({ NestedEditor: class {} }));
vi.mock("../src/ui/confirm-action", () => ({ confirmAction: vi.fn() }));

afterEach(() => { categoryControls.clear(); rows.clear(); vi.unstubAllGlobals(); });
function openEditor(plainBullet: boolean, timedTaskFormat = "mixed", allDay = false, repeatsEnabled = false, prioritiesEnabled = false, activityColorsEnabled = false) {
  vi.stubGlobal("window", { setTimeout: vi.fn() });
  const plugin = { data: configuration({ timedTaskFormat, prioritiesEnabled, activityColorsEnabled, activityColors: ["work", "health", "personal"].map(name => ({ tag: "#" + name, color: "#123456" })), repeatsEnabled, repeatNotePath: "Rules.md" }), startSeries: vi.fn(async () => true), saveActivityEdit: vi.fn(async () => true), getPlan: () => [], getWeeklyTasks: () => [], getAllDay: () => [] };
  const entry = { id: "1", name: "[[Plan]] #work", start: 540, duration: 30, allDay, plainBullet, done: !plainBullet };
  const dialog = new ActivityModal({} as never, plugin as never, "2026-12-09", entry);
  Object.assign(dialog, { contentEl: editorNode() });
  dialog.onOpen();
  return { plugin, save: () => (dialog as unknown as { save(): Promise<void> }).save() };
}

function categoryControl() {
  const trigger = categoryControls.get("tasktime-category-trigger")!;
  return {
    get value() { return trigger.value; },
    change(tag: string) {
      trigger.onclick!();
      categoryControls.get(tag || "Clear category")!.onclick!();
    },
  };
}

it.each([true, false])("synchronizes category with the title for event=%s", async event => {
  openEditor(event);
  expect(rows.has("Category")).toBe(false);
  const { save, plugin } = openEditor(event, "mixed", false, false, false, true);
  const category = categoryControl();
  expect(category.value).toBe("#work");
  rows.get("Name")!.change("Plan [[File]] #HEALTH #custom");
  expect(category.value).toBe("#health");
  category.change("");
  expect(rows.get("Name")!.value).toBe("Plan [[File]] #custom");
  category.change("#personal");
  await save();
  expect(plugin.saveActivityEdit).toHaveBeenCalledWith("2026-12-09", "2026-12-09",
    expect.objectContaining({ name: "Plan [[File]] #custom #personal", plainBullet: event }));
});

it.each([true, false])("uses the category title until the user types a name for event=%s", async event => {
  const { plugin, save } = openEditor(event, "mixed", false, false, false, true);
  const category = categoryControl(), name = rows.get("Name")!;
  name.change("  ");
  category.change("#work");
  expect(name.value).toBe("Work #work");
  category.change("#health");
  expect(name.value).toBe("Health #health");
  category.change("");
  expect(name.value).toBe("");
  category.change("#work");
  name.change("Work meeting [[Project]] #work #other ^abc");
  category.change("#personal");
  expect(name.value).toBe("Work meeting [[Project]] #other #personal ^abc");
  await save();
  expect(plugin.saveActivityEdit).toHaveBeenCalledWith("2026-12-09", "2026-12-09",
    expect.objectContaining({ name: name.value, plainBullet: event }));
});

it("recognizes saved defaults, respects typed titles and keeps other tags and block references", () => {
  const rules = [{ name: "Office hours", tag: "#task/work", color: "#123456" }, { tag: "#task/rest", color: "#abcdef" }];
  const work = "Office hours #task/work";
  expect(editorCategoryTitle("#task/work", rules).initialName).toBe(work);
  const editor = editorCategoryTitle(work, rules);
  expect(editor.choose(work, "#task/rest")).toBe("Rest #task/rest");
  editor.typed();
  expect(editor.choose("Rest #task/rest", "#task/work")).toBe("Rest #task/work");
  expect(editor.choose("#task/work #other ^ref", "#task/rest")).toBe("Rest #other #task/rest ^ref");
  expect(editor.choose("Rest #other #task/rest ^ref", "")).toBe("#other ^ref");
});

it("can switch a completed task to an event and warns about losing completion", async () => {
  const { plugin, save } = openEditor(false);
  expect(rows.get("Type")!.value).toBe("task");
  rows.get("Type")!.change("event");
  expect(rows.get("Completed")!.visible).toBe(false);
  expect(rows.get("Type")!.desc).toContain("removes the completed checkbox");
  expect(plugin.saveActivityEdit).not.toHaveBeenCalled();
  await save();
  expect(plugin.saveActivityEdit).toHaveBeenCalledWith("2026-12-09", "2026-12-09",
    expect.objectContaining({ plainBullet: true, done: false, start: 540, duration: 30, name: "[[Plan]] #work" }));
});
it("converts an event to an unchecked task and reveals completion", async () => {
  const { plugin, save } = openEditor(true);
  expect(rows.get("Type")!.value).toBe("event");
  expect(rows.get("Completed")!.visible).toBe(false);
  rows.get("Type")!.change("task");
  expect(rows.get("Completed")!.visible).toBe(true);
  await save();
  expect(plugin.saveActivityEdit).toHaveBeenCalledWith("2026-12-09", "2026-12-09",
    expect.objectContaining({ plainBullet: false, done: false }));
});
it.each([["checkbox", false], ["bullet", false], ["mixed", true]] as const)(
  "omits the type selector for %s with allDay=%s", (format, allDay) => {
    openEditor(format === "bullet", format, allDay);
    expect(rows.has("Type")).toBe(false);
  });

it("keeps Repeat optional and defaults to one occurrence", async () => {
  openEditor(false);
  expect(rows.has("Repeat")).toBe(false);
  const { plugin, save } = openEditor(true, "mixed", false, true);
  rows.get("Repeat")!.change("weekdays");
  rows.get("Ends")!.change("count");
  rows.get("Ends")!.change("5");
  await save();
  expect(plugin.startSeries).toHaveBeenCalledWith("2026-12-09", expect.objectContaining({ plainBullet: true }),
    expect.objectContaining({ frequency: "weekly", days: ["MO", "TU", "WE", "TH", "FR"], count: 5 }));
  expect(plugin.saveActivityEdit).not.toHaveBeenCalled();
});

it("accepts repeat options for all-day checkboxes and validates an inclusive end", async () => {
  const { plugin, save } = openEditor(false, "mixed", true, true);
  rows.get("Repeat")!.change("daily");
  rows.get("Ends")!.change("until");
  rows.get("Ends")!.change("2026-12-08");
  await save();
  expect(plugin.startSeries).not.toHaveBeenCalled();
  rows.get("Ends")!.change("2026-12-09");
  await save();
  expect(plugin.startSeries).toHaveBeenCalledWith("2026-12-09", expect.objectContaining({ allDay: true }),
    expect.objectContaining({ frequency: "daily", until: "2026-12-09" }));
});
it("edits the template with the remaining count and never submits a single-entry save", async () => {
  vi.stubGlobal("window", { setTimeout: vi.fn() });
  const { parseRepeatRules } = await import("../src/notes/repeat-rules");
  const text = ["```tasktime-repeat", "id: team", "frequency: daily", "start: 2026-12-01", "count: 10", "",
    "- 09:00 - 09:30 Review", "```"].join("\n");
  const rules = parseRepeatRules(text);
  const plugin = { data: configuration({ repeatsEnabled: true, repeatNotePath: "Rules.md" }),
    reviseSeries: vi.fn(async () => true), saveActivityEdit: vi.fn() };
  const edit = { snapshot: { text, path: "Rules.md", rules }, rule: rules[0], date: "2026-12-04" };
  const dialog = new ActivityModal({} as never, plugin as never, edit.date, rules[0].template, undefined, undefined, undefined, false, edit);
  Object.assign(dialog, { contentEl: editorNode() });
  dialog.onOpen();
  rows.get("Name")!.change("New name");
  await (dialog as unknown as { save(): Promise<void> }).save();
  expect(plugin.reviseSeries).toHaveBeenCalledWith(edit, edit.date, expect.objectContaining({ count: 7 }),
    expect.objectContaining({ name: "New name", plainBullet: true }));
  expect(plugin.saveActivityEdit).not.toHaveBeenCalled();
});

it("shows priority only for tasks during conversion and preserves markers on events", async () => {
  const { plugin, save } = openEditor(true, "mixed", false, false, true);
  const priority = rows.get("Priority")!;
  expect(priority.visible).toBe(false);
  rows.get("Type")!.change("task");
  expect(priority.visible).toBe(true);
  rows.get("Name")!.change("Plan ⏫ #work");
  expect(priority.value).toBe("⏫");
  priority.change("🔺");
  expect(rows.get("Name")!.value).toBe("Plan #work 🔺");
  rows.get("Type")!.change("event");
  expect(priority.visible).toBe(false);
  await save();
  expect(plugin.saveActivityEdit).toHaveBeenCalledWith("2026-12-09", "2026-12-09",
    expect.objectContaining({ plainBullet: true, name: "Plan #work 🔺" }));
});

it("uses the first three visible Quick Add shortcuts, including reordered children", () => {
  const rules = ["work", "work/call", "health", "rest"].map(tag => ({ tag: "#task/" + tag, color: "#123456" }));
  const order = [rules[3].tag, rules[1].tag];
  expect(categoryShortcuts(rules, [], [])).toEqual(rules.slice(0, 3));
  expect(categoryShortcuts(rules, order, [])).toEqual([rules[3], rules[1], rules[0]]);
  expect(categoryShortcuts(rules, order, [rules[3].tag, rules[0].tag])).toEqual([rules[1], rules[2]]);
  expect(categoryShortcuts(rules, [], rules.map(rule => rule.tag))).toEqual([]);
});

it.each([false, true])("starts timing only an unchanged active editor entry (event=%s)", async plainBullet => {
  vi.useFakeTimers();
  vi.stubGlobal("window", { setTimeout: vi.fn() });
  try {
    vi.setSystemTime(new Date(2026, 11, 9, 9, 10));
    const plugin = { data: configuration({ activityTimerEnabled: true, timedTaskFormat: "mixed" }),
      openFocus: vi.fn(), activityTimer: { fromEditor: vi.fn(), active: false } };
    const entry = { id: "1", start: 540, duration: 30, name: "Walk", plainBullet };
    const edit = () => {
      const dialog = new ActivityModal({} as never, plugin as never, "2026-12-09", entry);
      const close = vi.spyOn(dialog, "close");
      const button = { ...editorNode(), onclick: undefined as undefined | (() => void), hide: vi.fn() };
      const focus = { ...button };
      const actions = { ...editorNode(), hide: vi.fn(), createEl: (_tag: string, options: { cls: string }) =>
        options.cls === "tasktime-editor-focus" ? focus : button };
      const header = { ...editorNode(), createSpan: (options?: { cls: string }) => options ? actions : editorNode() };
      Object.assign(dialog, { contentEl: { ...editorNode(), createEl: (tag: string) => tag === "h3" ? header : editorNode() } });
      dialog.onOpen();
      return { button, close, focus };
    };
    const { button, close, focus } = edit();
    rows.get("Name")!.change("Unsaved");
    focus.onclick!();
    expect(plugin.openFocus).not.toHaveBeenCalled();
    await button.onclick!();
    expect(close).not.toHaveBeenCalled();
    expect(plugin.activityTimer.fromEditor).not.toHaveBeenCalled();
    rows.get("Name")!.change("Walk");
    await button.onclick!();
    expect(close).not.toHaveBeenCalled();
    expect(plugin.activityTimer.fromEditor).toHaveBeenCalledWith(entry, expect.any(Function));
    plugin.activityTimer.active = true;
    expect(edit().button.onclick).toBeUndefined();
    const recording = edit();
    recording.focus.onclick!();
    expect(recording.close).toHaveBeenCalledOnce();
    expect(plugin.openFocus).toHaveBeenCalledWith(entry.id);
    plugin.activityTimer.active = false;
    const stale = edit();
    vi.setSystemTime(new Date(2026, 11, 9, 9, 30));
    stale.button.onclick!();
    stale.focus.onclick!();
    expect(plugin.openFocus).toHaveBeenCalledOnce();
    expect(edit().focus.onclick).toBeUndefined();
    expect(stale.close).not.toHaveBeenCalled();
    expect(plugin.activityTimer.fromEditor).toHaveBeenCalledOnce();
    expect(edit().button.onclick).toBeUndefined();
  } finally { vi.useRealTimers(); }
});
