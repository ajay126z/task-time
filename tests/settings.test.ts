import { beforeEach, expect, it, vi } from "vitest";
import type { Setting, SettingDefinition, SettingDefinitionGroup, SettingDefinitionPage, SettingDefinitionItem } from "obsidian";
vi.mock("../src/integrations/daily", () => ({ findDailyNote: vi.fn() }));
vi.mock("../src/ui/confirm-action", () => ({ confirmAction: vi.fn() }));
vi.mock("obsidian", () => ({
  Platform: { isMobile: false },
  PluginSettingTab: class { constructor(public app: unknown) {} update = vi.fn(); },
  Notice: vi.fn(),
  AbstractInputSuggest: class { onSelect() {} },
  FuzzySuggestModal: class {
    setPlaceholder() {}
    open() {
      const self = this as unknown as { getItems(): { path: string }[]; getItemText(item: unknown): string; onChooseItem(item: unknown): void };
      const item = self.getItems().find(file => self.getItemText(file) === "B/Rules.md");
      if (item) self.onChooseItem(item);
    }
  },
}));
vi.mock("../src/integrations/journals", () => ({ dailyJournals: vi.fn(async () => ["Personal"]), weeklyJournals: vi.fn(async () => ["Weekly"]) }));
import { confirmAction } from "../src/ui/confirm-action";
import { dailyJournals } from "../src/integrations/journals";
import { TaskTimeSettingTab } from "../src/ui/settings";
import { activityDisplay, configuration } from "../src/core/config";

function fixture(saved: unknown = null, app = {}) {
  const plugin = { app, data: configuration(saved), resetNoteCache: vi.fn(), persist: vi.fn(async () => {}), syncAll: vi.fn(async () => {}) };
  const tab = new TaskTimeSettingTab({} as never, plugin as never);
  const flatten = (items: SettingDefinitionItem[]): SettingDefinition[] =>
    items.flatMap(item => "items" in item ? flatten(item.items ?? []) : [item as SettingDefinition]);
  const definitions = () => flatten(tab.getSettingDefinitions());
  const render = (name: string, items = definitions()) => {
    let change: (value: any) => unknown = () => {}, click: () => unknown = () => {};
    const control = {
      inputEl: { rows: 0, setAttribute: vi.fn() },
      setValue() { return this; }, setPlaceholder() { return this; }, addOption() { return this; }, setLimits() { return this; }, setButtonText() { return this; },
      onChange(callback: typeof change) { change = callback; return this; }, onClick(callback: typeof click) { click = callback; return this; },
    };
    const build = (fn: (c: typeof control) => void) => { fn(control); return setting; };
    const setting = { settingEl: { isConnected: true, addClass: vi.fn() }, setDesc: vi.fn(), addTextArea: build, addDropdown: build, addToggle: build, addText: build, addSlider: build, addButton: build };
    items.find(def => def.name === name)!.render!(setting as unknown as Setting, {} as never);
    return { change: (value: unknown) => change(value), click: () => click(), setting };
  };
  return { plugin, tab, definitions, render };
}
beforeEach(() => vi.clearAllMocks());
it("exposes searchable settings without writes or journal queries during indexing", () => {
  const f = fixture({ noteSource: "journals" });
  expect(f.definitions().map(d => d.name)).toEqual(expect.arrayContaining(["Daily journal", "Enable day hours", "Grid line interval", "Enable priorities"]));
  expect(f.definitions().some(d => d.name === "High priority")).toBe(false);
  expect(f.plugin.persist).not.toHaveBeenCalled(); expect(dailyJournals).not.toHaveBeenCalled();
});
it("persists independent copy preferences and hides catch-up when generation is off", async () => {
  const f = fixture({ repeatsEnabled: true });
  expect(f.plugin.data.generateFutureRepeats).toBe(false);
  await f.render("Generate missed occurrences").change(true);
  expect(configuration(f.plugin.data).generateMissedRepeats).toBe(true);
  await f.render("Automatically generate today’s copies").change(false);
  await f.render("Generate repeats in new future Daily Notes").change(true);
  expect(configuration(f.plugin.data).generateFutureRepeats).toBe(true);
  expect(f.definitions().map(d => d.name)).not.toContain("Generate missed occurrences");
});

it("persists source changes and rebuilds conditional definitions", async () => {
  const f = fixture();
  await f.render("Enable Weekly Tasks").change(true);
  expect(f.plugin.resetNoteCache).toHaveBeenCalledOnce(); expect(f.plugin.persist).toHaveBeenCalledOnce(); expect(f.tab.update).toHaveBeenCalledOnce();
  expect(f.definitions().some(d => d.name === "Weekly tasks heading")).toBe(true);
  await f.render("Daily schedule heading").change("## Agenda");
  expect(f.plugin.data.noteHeading).toBe("Agenda");
});
it("remembers the priority format and keeps hidden tag mappings", async () => {
  const f = fixture({ priorityTags: { high: "#urgent" } });
  const names = () => f.definitions().map(d => d.name);
  expect(names()).not.toContain("Priority format");
  expect(f.plugin.data.priorityFormat).toBe("both");
  await f.render("Enable priorities").change(true);
  await f.render("Priority format").change("emoji");
  expect(names()).not.toContain("High priority");
  expect(configuration(f.plugin.data).priorityFormat).toBe("emoji");
  await f.render("Priority format").change("tags");
  expect(names()).toContain("High priority");
  await f.render("Enable priorities").change(false);
  expect(configuration(f.plugin.data).priorityFormat).toBe("tags");
  expect(f.plugin.data.priorityTags.high).toBe("#urgent");
  expect(configuration({ priorityFormat: "invalid" }).priorityFormat).toBe("both");
});
it("keeps priority validation and horizontal-layout fallback", async () => {
  const f = fixture({ prioritiesEnabled: true, weekLayout: "horizontal" });
  const priority = f.render("High priority");
  await priority.change("bad tag"); expect(f.plugin.persist).not.toHaveBeenCalled();
  await priority.change("#priority/medium"); expect(f.plugin.persist).not.toHaveBeenCalled();
  await priority.change("#urgent"); expect(f.plugin.data.priorityTags.high).toBe("#urgent");
  await f.render("Enable horizontal Week view").change(false); expect(f.plugin.data.weekLayout).toBe("vertical");
});
it("saves valid hours together and rejects an inverted range", async () => {
  const f = fixture({ dayHoursEnabled: true, startHour: 8, endHour: 18 });
  const defs = f.definitions();
  const start = f.render("Start time", defs), end = f.render("End time", defs);
  const save = f.render("Save day hours", defs).click;
  start.change("20:00"); end.change("10:00"); await save();
  start.change(""); await save();
  expect(f.plugin.persist).not.toHaveBeenCalled();
  expect(f.plugin.data.startHour).toBe(8);
  start.change("08:30"); end.change("17:07"); await save();
  expect(configuration(f.plugin.data)).toMatchObject({ startHour: 8, startMinute: 30, endHour: 17, endMinute: 7 });
  expect(f.plugin.persist).toHaveBeenCalledOnce();
  end.change("00:00"); await save();
  expect(configuration(f.plugin.data)).toMatchObject({ endHour: 24, endMinute: 0 });
});
it("does not populate a detached journal row after its async lookup", async () => {
  const f = fixture({ noteSource: "journals" });
  const { setting } = f.render("Daily journal"); setting.settingEl.isConnected = false;
  await Promise.resolve(); await Promise.resolve();
  expect(dailyJournals).toHaveBeenCalledOnce(); expect(setting.setDesc).toHaveBeenCalledTimes(1);
});

it("saves Week display preferences without changing the configured week boundary", async () => {
  const f = fixture({ weekStartsOn: 0 });
  expect(f.plugin.data).toMatchObject({ weekDaysShown: 7, shadeWeekends: false });
  for (const count of [1, 2, 3, 4, 5, 6, 7, "workweek"]) {
    await f.render("Days shown on desktop").change(String(count));
    expect(configuration(f.plugin.data).weekDaysShown).toBe(count);
  }
  await f.render("Shade weekends").change(true);
  expect(configuration(f.plugin.data)).toMatchObject({ weekStartsOn: 0, weekDaysShown: "workweek", shadeWeekends: true });
  expect(f.plugin.persist).toHaveBeenCalledTimes(9);
  for (const invalid of [0, 8, 3.5, "invalid"]) expect(configuration({ weekDaysShown: invalid }).weekDaysShown).toBe(7);
});

it("saves independent daily and weekly section formats", async () => {
  const f = fixture();
  expect(f.definitions().some(d => d.name === "Weekly heading level")).toBe(false);
  await f.render("Daily heading level").change("3");
  await f.render("Add separator before daily heading").change(true);
  await f.render("Enable Weekly Tasks").change(true);
  await f.render("Weekly heading level").change("1");
  await f.render("Add separator before weekly heading").change(false);
  expect(configuration(f.plugin.data)).toMatchObject({
    dailyHeadingLevel: 3, dailyHeadingSeparator: true, weeklyHeadingLevel: 1, weeklyHeadingSeparator: false,
  });
  expect(f.plugin.persist).toHaveBeenCalledTimes(5);
});

it("defaults day hours off and retains the saved range and timer across toggles", async () => {
  const f = fixture({ startHour: 7, endHour: 20, hideOutsideHours: true });
  expect(f.plugin.data.dayHoursEnabled).toBe(false);
  for (const enabled of [false, true, false]) {
    if (enabled !== f.plugin.data.dayHoursEnabled) await f.render("Enable day hours").change(enabled);
    for (const name of ["Start time", "End time", "Save day hours", "Hide hours outside day hours"]) {
      expect(f.definitions().some(def => def.name === name)).toBe(enabled);
    }
    expect(configuration(f.plugin.data)).toMatchObject({
      dayHoursEnabled: enabled, startHour: 7, endHour: 20, hideOutsideHours: true,
    });
  }
  expect(f.plugin.persist).toHaveBeenCalledTimes(2);
  expect(f.tab.update).toHaveBeenCalledTimes(2);
});

it("remembers the shared Blocks shape even when progress summaries are off", async () => {
  const f = fixture({ timeBlocksEnabled: false });
  expect(configuration(null).blockShape).toBe("rectangle");
  expect(configuration({ blockShape: "unknown" }).blockShape).toBe("rectangle");
  for (const shape of ["circle", "square", "rectangle"]) {
    await f.render("Block shape").change(shape);
    expect(configuration(f.plugin.data)).toMatchObject({ blockShape: shape, timeBlocksEnabled: false });
  }
  expect(f.plugin.persist).toHaveBeenCalledTimes(3);
});

it("persists time blocks independently of grid settings and hides duration when disabled", async () => {
  const f = fixture({ gridInterval: 30 });
  const hasDuration = () => f.definitions().some(row => row.name === "Day blocks");
  expect(hasDuration()).toBe(false);
  await f.render("Enable time blocks").change(true);
  expect(hasDuration()).toBe(true);
  for (const duration of [15, 30, 60, 10, 15]) {
    await f.render("Day blocks").change(String(duration));
    expect(configuration(f.plugin.data)).toMatchObject({ timeBlocksEnabled: true, blockDurations: { day: duration }, gridInterval: 30 });
  }
  await f.render("Grid line interval").change("60");
  await f.render("Enable time blocks").change(false);
  expect(hasDuration()).toBe(false);
  expect(configuration(f.plugin.data)).toMatchObject({ timeBlocksEnabled: false, blockDurations: { day: 15 }, gridInterval: 60 });
  expect(f.plugin.persist).toHaveBeenCalledTimes(8);
});

it("saves valid named slices only when requested and keeps the schedule across toggles", async () => {
  const f = fixture({ timeBlocksEnabled: true });
  expect(f.definitions().some(d => d.name === "Day slices")).toBe(false);
  await f.render("Enable day slices").change(true);
  const editor = f.render("Day slices");
  const before = f.plugin.data.daySliceSchedule;
  editor.change("10:00 Work");
  editor.click();
  expect(f.plugin.data.daySliceSchedule).toBe(before);
  const schedule = "00:00 Night\n07:30 Morning";
  editor.change(schedule);
  expect(f.plugin.data.daySliceSchedule).toBe(before);
  editor.click();
  await f.render("Enable time blocks").change(false);
  expect(f.definitions().some(d => d.name === "Enable day slices")).toBe(false);
  expect(configuration(f.plugin.data).daySliceSchedule).toBe(schedule);
});

it("persists independent block ranges without changing calendar visibility", async () => {
  const f = fixture({ dayHoursEnabled: true, hideOutsideHours: false });
  const hasWeekRange = () => f.definitions().some(d => d.name === "Week block calculation range");
  expect(hasWeekRange()).toBe(false);
  await f.render("Enable time blocks").change(true);
  expect(f.plugin.data.timeBlockCalculationRanges).toEqual({ day: "calendar", week: "calendar" });
  await f.render("Day block calculation range").change("day-hours");
  await f.render("Week block calculation range").change("full-day");
  await f.render("Week blocks").change("0");
  expect(hasWeekRange()).toBe(false);
  await f.render("Week blocks").change("60");
  expect(hasWeekRange()).toBe(true);
  expect(configuration(f.plugin.data)).toMatchObject({
    timeBlockCalculationRanges: { day: "day-hours", week: "full-day" },
    dayHoursEnabled: true, hideOutsideHours: false,
  });
  expect(f.plugin.persist).toHaveBeenCalledTimes(5);
});

it("upgrades shared ranges and timer toggles and validates each view independently", () => {
  const all = (range: string) => ({ day: range, week: range });
  expect(configuration({ timeBlocksFollowTimer: true }).timeBlockCalculationRanges).toEqual(all("calendar"));
  const full = configuration({ timeBlocksFollowTimer: false });
  expect(full.timeBlockCalculationRanges).toEqual(all("full-day"));
  expect(full).not.toHaveProperty("timeBlocksFollowTimer");
  for (const range of ["calendar", "day-hours", "full-day"]) {
    const saved = configuration({ timeBlocksFollowTimer: false, timeBlockCalculationRange: range });
    expect(saved.timeBlockCalculationRanges).toEqual(all(range));
    expect(saved).not.toHaveProperty("timeBlockCalculationRange");
  }
  expect(configuration({ timeBlockCalculationRange: "day-hours", timeBlockCalculationRanges: {
    week: "invalid", month: "full-day", extra: "ignored",
  } }).timeBlockCalculationRanges).toEqual({ day: "day-hours", week: "calendar" });
});

it("migrates the shared duration and persists independent view choices across master toggles", async () => {
  expect(configuration(null).blockDurations).toEqual({ day: 10, week: 60 });
  const f = fixture({ timeBlocksEnabled: true, blockDuration: 15, daySlicesEnabled: true });
  expect(f.plugin.data.blockDurations).toEqual({ day: 15, week: 15 });
  await f.render("Week blocks").change("60");
  await f.render("Day blocks").change("0");
  expect(f.definitions().some(row => row.name === "Enable day slices" || row.name === "Day slices")).toBe(false);
  await f.render("Day blocks").change("10");
  expect(f.definitions().some(row => row.name === "Day slices")).toBe(true);
  await f.render("Enable time blocks").change(false);
  await f.render("Enable time blocks").change(true);
  expect(configuration(f.plugin.data).blockDurations).toEqual({ day: 10, week: 60 });
});

it("selects weekend days in week order and saves them independently of shading", () => {
  const f = fixture({ weekStartsOn: 1 });
  expect(f.plugin.data.weekendDays).toEqual([0, 6]);
  const buttons = new Map<string, { click: () => void; attrs: Record<string, string> }>();
  const setting = {
    settingEl: { addClass: vi.fn() }, controlEl: { addClass: vi.fn() },
    addButton(build: (button: unknown) => void) {
      const attrs: Record<string, string> = {};
      build({
        setButtonText: vi.fn(),
        buttonEl: { setAttribute(key: string, value: string) { attrs[key] = value; } },
        onClick(click: () => void) { buttons.set(attrs["aria-label"], { click, attrs }); },
      });
    },
  };
  f.definitions().find(row => row.name === "Weekend days")!.render!(setting as unknown as Setting, {} as never);
  expect([...buttons.keys()][0]).toBe("Monday");
  buttons.get("Sunday")!.click();
  buttons.get("Friday")!.click();
  expect(buttons.get("Friday")!.attrs["aria-pressed"]).toBe("true");
  expect(buttons.get("Sunday")!.attrs["aria-pressed"]).toBe("false");
  expect(configuration(f.plugin.data)).toMatchObject({ weekendDays: [5, 6], shadeWeekends: false });
  expect(f.plugin.persist).toHaveBeenCalledTimes(2);
});

it("keeps at least one working day and validates stored weekend choices", () => {
  expect(configuration({ weekendDays: [5, 6, 5, 8, "0"] }).weekendDays).toEqual([5, 6]);
  expect(configuration({ weekendDays: [] }).weekendDays).toEqual([]);
  expect(configuration({ weekendDays: [0, 1, 2, 3, 4, 5, 6] }).weekendDays).toEqual([0, 6]);
});

it("keeps the Week block scope when Week blocks are turned off and back on", async () => {
  const f = fixture({ timeBlocksEnabled: true });
  const name = "Week block calculation scope";
  expect(f.plugin.data.weekBlockScope).toBe("displayed");
  expect(configuration({ weekBlockScope: "invalid" }).weekBlockScope).toBe("displayed");
  await f.render(name).change("workweek");
  expect(configuration(f.plugin.data).weekBlockScope).toBe("workweek");
  await f.render(name).change("full-week");
  await f.render("Week blocks").change("0");
  expect(f.definitions().some(row => row.name === name)).toBe(false);
  await f.render("Week blocks").change("60");
  expect(configuration(f.plugin.data).weekBlockScope).toBe("full-week");
  await f.render(name).change("displayed");
  expect(configuration(f.plugin.data).weekBlockScope).toBe("displayed");
});

it("preserves the opt-in weekday filter when Cycle blocks are disabled and restored", async () => {
  const f = fixture({ timeBlocksEnabled: true, cycleEnabled: true, excludeCycleWeekends: false });
  const name = "Exclude weekends from Cycle totals";
  expect(f.plugin.data.excludeCycleWeekends).toBe(false);
  await f.render(name).change(true);
  await f.render("Cycle blocks").change("0");
  await f.render("Cycle blocks").change("60");
  expect(f.definitions().some(d => d.name === name)).toBe(true);
  expect(configuration(f.plugin.data).excludeCycleWeekends).toBe(true);
  await f.render(name).change(false);
  expect(configuration(f.plugin.data).excludeCycleWeekends).toBe(false);
  expect(f.plugin.persist).toHaveBeenCalledTimes(4);
});

it("saves the desktop toolbar choice and defaults to automatic for old or invalid settings", async () => {
  const f = fixture();
  expect(f.plugin.data.desktopViewOptions).toBe("auto");
  expect(configuration({ desktopViewOptions: "unknown" }).desktopViewOptions).toBe("auto");
  for (const choice of ["menu", "buttons", "auto"]) {
    await f.render("Desktop view options").change(choice);
    expect(configuration(f.plugin.data).desktopViewOptions).toBe(choice);
  }
  expect(f.plugin.persist).toHaveBeenCalledTimes(3);
});

it("preserves desktop Week settings and saves the mobile display independently", async () => {
  const f = fixture({ weekDaysShown: 4 });
  expect(f.plugin.data.mobileWeekDaysShown).toBe(3);
  expect(configuration({ mobileWeekDaysShown: 8 }).mobileWeekDaysShown).toBe(3);
  for (const value of [1, 2, 3, 4, 5, 6, 7, "workweek"]) {
    await f.render("Days shown on mobile").change(String(value));
    expect(configuration(f.plugin.data)).toMatchObject({ weekDaysShown: 4, mobileWeekDaysShown: value });
  }
  await f.render("Days shown on desktop").change("7");
  expect(configuration(f.plugin.data)).toMatchObject({ weekDaysShown: 7, mobileWeekDaysShown: "workweek" });
});

it("defaults to Mixed and persists the timed task format without changing notes", async () => {
  const f = fixture();
  expect(f.plugin.data.timedTaskFormat).toBe("mixed");
  expect(configuration({ timedTaskFormat: "other" }).timedTaskFormat).toBe("mixed");
  expect(configuration({ timedTaskFormat: "checkbox" }).timedTaskFormat).toBe("checkbox");
  await f.render("Timed task format").change("bullet");
  expect(configuration(f.plugin.data).timedTaskFormat).toBe("bullet");
  expect(f.plugin.persist).toHaveBeenCalledOnce();
  expect(f.plugin.resetNoteCache).toHaveBeenCalledOnce();
});

it("only offers the saved default entry type in Mixed mode", async () => {
  const f = fixture();
  const visible = () => f.definitions().some(d => d.name === "Default entry type");
  expect(f.plugin.data.defaultEntryType).toBe("task");
  expect(configuration({ defaultEntryType: "unknown" }).defaultEntryType).toBe("task");
  await f.render("Default entry type").change("event");
  expect(f.plugin.persist).toHaveBeenCalledOnce();
  expect(f.plugin.resetNoteCache).not.toHaveBeenCalled();
  expect(configuration(f.plugin.data).defaultEntryType).toBe("event");
  for (const format of ["checkbox", "bullet"]) {
    await f.render("Timed task format").change(format);
    expect(visible()).toBe(false);
  }
  await f.render("Timed task format").change("mixed");
  expect(visible()).toBe(true);
  expect(f.plugin.data.defaultEntryType).toBe("event");
});

it("remembers Mixed mode and refreshes the planner", async () => {
  const f = fixture();
  await f.render("Timed task format").change("mixed");
  expect(configuration(f.plugin.data).timedTaskFormat).toBe("mixed");
  expect(f.plugin.resetNoteCache).toHaveBeenCalledOnce();
  expect(f.plugin.persist).toHaveBeenCalledOnce();
});

it("groups settings into native pages with live summaries and no nested navigation", () => {
  const f = fixture(null, { vault: { getFileByPath: (path: string) => ({ path }) } });
  const groups = f.tab.getSettingDefinitions() as SettingDefinitionGroup[];
  expect(groups.map(g => g.heading)).toEqual(["General", "Views", "Planning", "Advanced"]);
  const pages = groups.flatMap(g => g.items as SettingDefinitionPage[]);
  expect(pages.map(page => page.name)).toEqual([
    "Notes and storage", "Calendar preferences", "Appearance", "Day", "Week", "Cycle", "Blocks",
    "Day hours", "Time blocks", "Activity timer", "Categories", "Priorities", "Repeating activities", "Integrations", "Troubleshooting",
  ]);
  for (const page of pages) {
    expect(page.type).toBe("page");
    expect(page.items?.length).toBeGreaterThan(0);
    for (const group of page.items as SettingDefinitionGroup[]) {
      expect(group.type).toBe("group");
      expect(group.items?.every(item => "render" in item)).toBe(true);
    }
  }
  const summary = (name: string) => {
    const value = pages.find(page => page.name === name)!.displayValue;
    return typeof value === "function" ? value() : value;
  };
  expect(summary("Day hours")).toBe("All hours");
  Object.assign(f.plugin.data, { dayHoursEnabled: true, startHour: 8, endHour: 17 });
  expect(summary("Day hours")).toBe("08:00–17:00");
  expect(summary("Repeating activities")).toBe("Off");
  f.plugin.data.repeatsEnabled = true;
  expect(summary("Repeating activities")).toBe("Choose note");
  f.plugin.data.repeatNotePath = "Plan.md";
  expect(summary("Repeating activities")).toBe("Automatic");
  f.plugin.data.autoGenerateRepeats = false;
  expect(summary("Repeating activities")).toBe("Manual");
  expect(f.definitions().map(d => d.name)).toEqual(expect.arrayContaining(["Review recovery", "Manage repeats", "Repeat heading"]));
  expect(f.plugin.persist).not.toHaveBeenCalled();
});

it("hides rule setup until enabled, chooses by full path and retains the path when disabled", async () => {
  const files = [{ path: "A/Rules.md" }, { path: "B/Rules.md" }];
  const vault = { getMarkdownFiles: vi.fn(() => files), getFileByPath: (name: string) => files.find(file => file.path === name), create: vi.fn() };
  const f = fixture(null, { vault });
  const names = () => f.definitions().map(row => row.name);
  expect(names()).not.toContain("Repeat rules note");
  await f.render("Enable repeating tasks and events").change(true);
  expect(names()).toContain("Create repeat rules note");
  expect(vault.getMarkdownFiles).not.toHaveBeenCalled();
  f.render("Repeat rules note").click();
  await Promise.resolve();
  expect(f.plugin.data.repeatNotePath).toBe("B/Rules.md");
  expect(names()).toContain("Check repeat rules");
  expect(names()).not.toContain("Create repeat rules note");
  files.pop();
  expect(names()).toContain("Create repeat rules note");
  expect(names()).not.toContain("Manage repeats");
  expect(names()).not.toContain("Review recovery");
  expect(f.definitions().find(row => row.name === "Repeat rules note")?.desc).toContain("Missing note · B/Rules.md");
  files.push({ path: "B/Rules.md" });
  expect(names()).not.toContain("Create repeat rules note");
  await f.render("Enable repeating tasks and events").change(false);
  expect(names()).not.toContain("Check repeat rules");
  expect(configuration(f.plugin.data).repeatNotePath).toBe("B/Rules.md");
  expect(vault.create).not.toHaveBeenCalled();
});

it("creates the confirmed custom path, selects it and checks the starter note without scheduling", async () => {
  let file: { path: string } | null = null;
  let contents = "";
  const vault = {
    getAbstractFileByPath: () => file, getFolderByPath: () => null, createFolder: vi.fn(),
    create: vi.fn(async (path: string, text: string) => { contents = text; file = { path }; return file; }),
    getFileByPath: () => file, read: vi.fn(async () => contents),
  };
  const f = fixture({ repeatsEnabled: true }, { vault });
  vi.mocked(confirmAction).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const items = f.definitions();
  const folder = f.render("Choose folder", items);
  const name = f.render("Repeat note name", items);
  const create = f.render("Create repeat rules note", items);
  expect(create.setting.setDesc).toHaveBeenLastCalledWith("TaskTime Repeats.md");
  await folder.change("Planning/");
  await name.change("Invalid/Name");
  await create.click();
  expect(confirmAction).not.toHaveBeenCalled();
  await name.change("Repeats.md");
  expect(create.setting.setDesc).toHaveBeenLastCalledWith("Planning/Repeats.md");
  await create.click();
  expect(vault.createFolder).not.toHaveBeenCalled();
  expect(f.plugin.data.repeatNotePath).toBe("");
  await create.click();
  expect(vault.createFolder).toHaveBeenCalledWith("Planning");
  expect(vault.create).toHaveBeenCalledOnce();
  expect(f.plugin.data.repeatNotePath).toBe("Planning/Repeats.md");
  expect(f.definitions().map(row => row.name)).not.toContain("Create repeat rules note");
  const check = f.render("Check repeat rules");
  await check.click();
  expect(check.setting.setDesc).toHaveBeenCalledWith(expect.stringContaining("No rules found"));
  expect(vault.create).toHaveBeenCalledOnce();
});

it("persists optional repeat formatting independently of daily and weekly headings", async () => {
  const f = fixture({ repeatsEnabled: true, repeatNotePath: "Rules.md" }, { vault: { getFileByPath: () => ({ path: "Rules.md" }) } });
  expect(f.plugin.data).toMatchObject({ repeatHeading: "", repeatHeadingLevel: 2, repeatHeadingSeparator: false });
  await f.render("Repeat heading").change("### Meetings");
  await f.render("Repeat heading level").change("4");
  await f.render("Add divider before repeat rules").change(true);
  expect(configuration(f.plugin.data)).toMatchObject({ repeatHeading: "Meetings", repeatHeadingLevel: 4,
    repeatHeadingSeparator: true, dailyHeadingLevel: 2, weeklyHeadingLevel: 2 });
});

it("persists the Quick Add focus choice and defaults to Name", async () => {
  const f = fixture({ activityColorsEnabled: true });
  expect(f.plugin.data.quickAddFocus).toBe("name");
  await f.render("Quick Add initial focus").change("search");
  expect(configuration(f.plugin.data).quickAddFocus).toBe("search");
  expect(configuration({ quickAddFocus: "invalid" }).quickAddFocus).toBe("name");
});

it("keeps appearance independent of progress and retains colors when disabled", async () => {
  const f = fixture();
  const names = () => f.definitions().map(d => d.name);
  expect(names()).not.toContain("Show activity legend");
  expect(f.plugin.data.showPaintButton).toBe(true);
  await f.render("Show Paint in Blocks").change(false);
  expect(configuration(f.plugin.data).showPaintButton).toBe(false);
  expect(f.plugin.data.showBlockTags).toBe(false);
  await f.render("Show category tags").change(true);
  expect(configuration(f.plugin.data).showBlockTags).toBe(true);
  await f.render("Block density").change("roomy");
  await f.render("Block spacing").change("2");
  await f.render("Enable activity colors").change(true);
  expect(names()).toContain("Category list");
  await f.render("Show activity legend").change(false);
  await f.render("Enable activity colors").change(false);
  expect(names()).not.toContain("Category list");
  expect(configuration(f.plugin.data)).toMatchObject({
    blockSpacing: 2, blockDensity: "roomy", activityColorsEnabled: false,
    showActivityLegend: false, timeBlocksEnabled: false, activityColors: configuration(null).activityColors,
  });
});

it("keeps appearance defaults and saves independent clock and block preferences", async () => {
  const f = fixture({ clockTickInterval: 0, clockLabelInterval: 8, showBlockLabels: "no", showBlockProgress: null });
  expect(f.plugin.data).toMatchObject({ clockTickInterval: 10, clockLabelInterval: 1, blockLabelMode: "both", showBlockProgress: true });
  expect(f.definitions().map(item => item.name)).toEqual(expect.arrayContaining(["Clock preview", "Grid preview", "Block preview"]));
  await f.render("Clock ticks").change("15");
  await f.render("Clock numbers").change("0");
  await f.render("Activity labels").change("none");
  await f.render("Show block progress").change(false);
  expect(configuration(f.plugin.data)).toMatchObject({
    clockTickInterval: 15, clockLabelInterval: 0, gridInterval: 30, blockDurations: { day: 10, week: 60 },
    blockLabelMode: "none", showBlockProgress: false, timeBlocksEnabled: false,
  });
  expect(f.plugin.persist).toHaveBeenCalledTimes(4);
});

it("confirms page resets, preserves unrelated settings and skips Markdown actions", async () => {
  const f = fixture({ activityColorsEnabled: true, updateCategoryNotes: true, blockShape: "circle", noteHeading: "Plan" });
  const reset = f.render("Reset Categories");
  vi.mocked(confirmAction).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await reset.click();
  expect(f.plugin.persist).not.toHaveBeenCalled();
  expect(f.plugin.data.activityColorsEnabled).toBe(true);
  await reset.click();
  expect(f.plugin.persist).toHaveBeenCalledTimes(1);
  expect(f.plugin.data).toEqual(configuration({ blockShape: "circle", noteHeading: "Plan" }));
  expect(f.definitions().some(d => d.name === "Category preview")).toBe(false);
  expect(f.definitions().filter(d => String(d.name).startsWith("Reset "))).toHaveLength(14);
});

it("keeps existing settings when a reset fails", async () => {
  const f = fixture({ blockShape: "circle" });
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  f.plugin.persist.mockRejectedValueOnce(new Error("Save failed"));
  await f.render("Reset Blocks").click();
  expect(f.plugin.data.blockShape).toBe("circle");
});

it("shows only applicable provider and range options and refreshes without saving", async () => {
  const f = fixture({ timeBlocksEnabled: true });
  const names = () => f.definitions().map(def => def.name);
  expect(names()).not.toContain("Weekly note source");
  expect(names()).not.toContain("Day block calculation range");
  await f.render("Sync now").click();
  expect(f.plugin.syncAll).toHaveBeenCalledOnce();
  expect(f.plugin.persist).not.toHaveBeenCalled();
  await f.render("Enable Weekly Tasks").change(true);
  await f.render("Enable day hours").change(true);
  expect(names()).not.toContain("Weekly note source");
  expect(names()).toContain("Note source");
  expect(names()).toContain("Day block calculation range");
});

it("keeps shared timers opt-in and resets the preference independently of Appearance", async () => {
  const f = fixture();
  expect(f.plugin.data.activityTimerSync).toBe(false);
  await f.render("Sync activity timer across devices").change(true);
  expect(configuration(f.plugin.data).activityTimerSync).toBe(true);
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Appearance").click();
  expect(f.plugin.data.activityTimerSync).toBe(true);
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Activity timer").click();
  expect(f.plugin.data.activityTimerSync).toBe(false);
});

it("defaults Activity Timer to full screen independently of Focus and restores it on reset", async () => {
  const f = fixture();
  expect(f.plugin.data.activityTimerFullScreen).toBe(true);
  await f.render("Open activity timer in full screen").change(false);
  expect(configuration(f.plugin.data).activityTimerFullScreen).toBe(false);
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Activity timer").click();
  expect(f.plugin.data.activityTimerFullScreen).toBe(true);
  expect(f.plugin.data.focusFullScreen).toBe(false);
});

it("opens Focus in a compact dialog by default and resets full screen with Appearance", async () => {
  const f = fixture();
  expect(f.plugin.data.focusFullScreen).toBe(false);
  await f.render("Open Focus mode in full screen").change(true);
  expect(configuration(f.plugin.data).focusFullScreen).toBe(true);
  expect(configuration({ focusFullScreen: "false" }).focusFullScreen).toBe(false);
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Appearance").click();
  expect(f.plugin.data.focusFullScreen).toBe(false);
});

it("persists planner tooltips and notifications independently and resets them with Appearance", async () => {
  const f = fixture();
  expect(f.plugin.data).toMatchObject({ showPlannerTooltips: true, showNotifications: true });
  await f.render("Show planner tooltips").change(false);
  expect(configuration(f.plugin.data)).toMatchObject({ showPlannerTooltips: false, showNotifications: true });
  await f.render("Show notifications").change(false);
  expect(configuration(f.plugin.data)).toMatchObject({ showPlannerTooltips: false, showNotifications: false, notifyAtStart: false, notifyAtEnd: false });
  await f.render("Notify at start").change(true);
  await f.render("Notify at end").change(true);
  await f.render("Notify for").change("events");
  expect(configuration(f.plugin.data)).toMatchObject({ notifyAtStart: true, notifyAtEnd: true, notificationType: "events" });
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Appearance").click();
  expect(f.plugin.data).toMatchObject({ showPlannerTooltips: true, showNotifications: true, notifyAtStart: false, notifyAtEnd: false });
});

it("upgrades hidden block labels and saves all four display options", async () => {
  const f = fixture({ showBlockLabels: false });
  expect(f.plugin.data.blockLabelMode).toBe("none");
  for (const mode of ["icon", "text", "both", "none"]) {
    await f.render("Activity labels").change(mode);
    expect(configuration(f.plugin.data).blockLabelMode).toBe(mode);
  }
  expect(configuration({ blockLabelMode: "unknown" }).blockLabelMode).toBe("both");
});

it("saves task status, event diamonds and completed shading independently and resets Blocks", async () => {
  const f = fixture({ showBlockTags: true, blockLabelMode: "text", blockTaskStatus: "invalid" });
  const defaults = { connectBlocks: true, blockSpacing: 2, blockTaskStatus: "completed", showBlockEventDiamond: false, softenCompletedBlocks: true };
  expect(f.plugin.data).toMatchObject({ ...defaults, showBlockTags: true, blockLabelMode: "text" });
  for (const mode of ["none", "checkbox", "dot"]) {
    await f.render("Task status indicator").change(mode);
    expect(configuration(f.plugin.data).blockTaskStatus).toBe(mode);
  }
  await f.render("Show event diamond").change(true);
  await f.render("Connect consecutive blocks").change(false);
  await f.render("Block spacing").change("4");
  expect(configuration(f.plugin.data)).toMatchObject({ connectBlocks: false, blockSpacing: 4 });
  await f.render("Soften completed activities").change(false);
  expect(configuration(f.plugin.data)).toMatchObject({ blockTaskStatus: "dot", showBlockEventDiamond: true, softenCompletedBlocks: false });
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Blocks").click();
  expect(f.plugin.data.blockTaskStatus).toBe("dot");
  vi.mocked(confirmAction).mockResolvedValueOnce(true);
  await f.render("Reset Appearance").click();
  expect(f.plugin.data).toMatchObject({ ...defaults, showBlockTags: false, blockLabelMode: "both" });
});

it("saves desktop panel placement and falls back to automatic on unknown settings", async () => {
  const f = fixture();
  expect(f.plugin.data.desktopTaskPanel).toBe("auto");
  expect(configuration({ desktopTaskPanel: "invalid" }).desktopTaskPanel).toBe("auto");
  for (const choice of ["left", "right", "bottom", "auto"]) {
    await f.render("Task panel position").change(choice);
    expect(configuration(f.plugin.data).desktopTaskPanel).toBe(choice);
  }
  expect(f.plugin.persist).toHaveBeenCalledTimes(4);
});

it("keeps Minimal Blocks opt-in and persists the Blocks toggle", async () => {
  const f = fixture();
  expect(f.plugin.data.enableMinimalBlocks).toBe(false);
  expect(configuration({ enableMinimalBlocks: "true" }).enableMinimalBlocks).toBe(false);
  for (const enabled of [true, false]) {
    await f.render("Enable Minimal Blocks").change(enabled);
    expect(configuration(f.plugin.data).enableMinimalBlocks).toBe(enabled);
  }
  expect(f.plugin.persist).toHaveBeenCalledTimes(2);
});

it("starts with Cycle hidden and remembers an anchor across period switches", async () => {
  const f = fixture();
  expect(f.plugin.data.cycleEnabled).toBe(false);
  expect(configuration({ cycleEnabled: "true", cycleAnchor: "2026-02-31" })).toMatchObject({ cycleEnabled: false, cycleAnchor: "" });
  await f.render("Enable Cycle view").change(true);
  expect(f.plugin.data.cycleAnchor).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(f.plugin.data.cycleWeeks).toBe(12);
  expect(f.plugin.data.continuousCycleAgenda).toBe(false);
  expect(f.plugin.data.showCycleActivityDots).toBe(true);
  await f.render("Show activity dots").change(false);
  expect(configuration(f.plugin.data).showCycleActivityDots).toBe(false);
  await f.render("Continuous cycle agenda").change(true);
  expect(configuration(f.plugin.data).continuousCycleAgenda).toBe(true);
  await f.render("Cycle length").change("6");
  await f.render("Cycle start date").change("2027-01-04");
  await f.render("Planning period").change("month");
  expect(configuration(f.plugin.data).cyclePeriod).toBe("month");
  await f.render("Planning period").change("quarter");
  expect(configuration(f.plugin.data)).toMatchObject({ cycleEnabled: true, cycleAnchor: "2027-01-04", cyclePeriod: "quarter" });
  expect(f.definitions().some(d => d.name === "Cycle length")).toBe(false);
  await f.render("Planning period").change("weeks");
  expect(configuration(f.plugin.data).cycleWeeks).toBe(6);
  await f.render("Enable Cycle view").change(false);
  expect(f.definitions().some(d => d.name === "Cycle start date")).toBe(false);
});

it("keeps time insights opt-in and independent of the time strip", async () => {
  const f = fixture({ timeBlocksEnabled: false });
  expect(configuration(null).timeInsightsEnabled).toBe(false);
  expect(f.definitions().some(d => d.name === "Enable time insights")).toBe(false);
  await f.render("Enable Cycle view").change(true);
  await f.render("Enable time insights").change(true);
  expect(configuration(f.plugin.data)).toMatchObject({ timeInsightsEnabled: true, timeBlocksEnabled: false });
});

it("configures calendar years and independent Cycle durations", async () => {
  const f = fixture({ cycleEnabled: true, timeBlocksEnabled: true });
  expect(f.plugin.data).toMatchObject({ cycleBlockDuration: 60, showCycleBlocks: true });
  await f.render("Planning period").change("year");
  for (const size of [10, 15, 30, 60]) {
    await f.render("Cycle blocks").change(String(size));
    expect(configuration(f.plugin.data)).toMatchObject({ cyclePeriod: "year", cycleBlockDuration: size });
  }
  await f.render("Cycle blocks").change("0");
  expect(configuration(f.plugin.data).showCycleBlocks).toBe(false);
});

it("places the independent Cycle range under Cycle blocks and preserves it when switched off", async () => {
  const f = fixture({ cycleEnabled: true, timeBlocksEnabled: true, dayHoursEnabled: true, cycleRange: "full-day" });
  const names = () => f.definitions().map(item => item.name);
  const label = "Cycle block calculation range";
  expect(names()[names().indexOf("Cycle blocks") + 1]).toBe(label);
  expect(names()).not.toContain("Cycle calculation range");
  for (const value of ["calendar", "full-day", "day-hours"]) {
    await f.render(label).change(value);
    expect(configuration(f.plugin.data).cycleRange).toBe(value);
  }
  expect(f.plugin.data.timeBlockCalculationRanges).toEqual({ day: "calendar", week: "calendar" });
  await f.render("Cycle blocks").change("0");
  expect(names()).not.toContain(label);
  expect(names()).toContain("Cycle calculation range");
  await f.render("Cycle blocks").change("60");
  expect(f.plugin.data.cycleRange).toBe("day-hours");
  await f.render("Enable day hours").change(false);
  expect(names()).not.toContain(label);
});

it("shares legacy preferences and saves only supported appearance overrides", async () => {
  const legacy = configuration({ showBlockLabels: false, blockTaskStatus: "dot", softenCompletedBlocks: false });
  const base = activityDisplay(legacy, "blocks");
  expect(base).toMatchObject({ blockLabelMode: "none", blockTaskStatus: "dot", softenCompletedBlocks: false });
  expect(activityDisplay(legacy, "clock")).toEqual(base);
  const f = fixture({ ...legacy, activityDisplayOverrides: {
    lists: { ...base, blockLabelMode: "both", id: "discard" }, other: base, clock: null,
  } });
  await f.render("Strike through completed titles").change(true);
  const saved = configuration(f.plugin.data);
  expect(saved.activityDisplayOverrides).toEqual({ lists: { ...base, blockLabelMode: "both" } });
  expect(activityDisplay(saved, "horizontal").strikeCompletedTitles).toBe(true);
  expect(activityDisplay(saved, "lists").strikeCompletedTitles).toBe(false);
  delete saved.activityDisplayOverrides.lists;
  expect(activityDisplay(saved, "lists")).toEqual(activityDisplay(saved, "blocks"));
});

it("keeps the 15 mobile pages searchable and limits desktop choices to the secondary Week group", () => {
  const f = fixture({ cycleEnabled: true, timeBlocksEnabled: true, prioritiesEnabled: true, mobileWeekDaysShown: 1 });
  const pages = () => (f.tab.getSettingDefinitions() as SettingDefinitionGroup[]).flatMap(g => g.items as SettingDefinitionPage[]);
  const desktop = pages();
  const original = f.definitions();
  Object.assign(f.tab, { containerEl: { ownerDocument: { body: { classList: { contains: (cls: string) => cls === "is-mobile" } } } } });
  const mobile = pages();
  expect(mobile).toHaveLength(15);
  expect(mobile.map(p => p.name)).toEqual(desktop.map(p => p.name));
  expect(mobile.every(p => !p.desc)).toBe(true);
  const week = mobile.find(p => p.name === "Week")!;
  expect(typeof week.displayValue === "function" && week.displayValue()).toBe("1 day");
  expect((week.items as SettingDefinitionGroup[]).map(g => g.heading)).toEqual(["Week layout", "Desktop", "Defaults"]);
  const controls = f.definitions();
  expect(controls.map(c => c.name).sort()).toEqual(original.map(c => c.name)
    .filter(name => name !== "Desktop view options" && name !== "Task panel position").sort());
  for (const control of controls) {
    const before = original.find(c => c.name === control.name);
    if (control.aliases) expect(control.aliases).toContain(before?.desc);
  }
  expect(controls.find(c => c.name === "Clock numbers")?.aliases).toContain("Choose how many hour labels to show on the ring.");
  expect(f.plugin.persist).not.toHaveBeenCalled();
});

it("keeps mobile priority validation inline and clears errors without repeating help", async () => {
  const f = fixture({ prioritiesEnabled: true, priorityFormat: "tags" });
  Object.assign(f.tab, { containerEl: { ownerDocument: { body: { classList: { contains: () => true } } } } });
  const high = f.render("High priority");
  await high.change("bad tag");
  expect(high.setting.setDesc).toHaveBeenLastCalledWith(expect.stringContaining("not been saved"));
  expect(f.plugin.persist).not.toHaveBeenCalled();
  await high.change("#top");
  expect(high.setting.setDesc).toHaveBeenLastCalledWith("");
  expect(f.plugin.data.priorityTags.high).toBe("#top");
});

it.each(["daily", "journals"])("unifies legacy mixed sources under %s without losing journal names", async source => {
  const f = fixture({ noteSource: source, weeklyNoteSource: source === "daily" ? "journals" : "periodic",
    weeklyTasksEnabled: true, journalName: "Personal", weeklyJournalName: "Weekly" });
  const names = () => f.definitions().map(def => def.name);
  expect(f.plugin.data.noteSource).toBe(source);
  expect(f.plugin.data).not.toHaveProperty("weeklyNoteSource");
  expect(names().filter(name => /note source/i.test(name))).toEqual(["Note source"]);
  expect(names().includes("Weekly journal")).toBe(source === "journals");
  await f.render("Note source").change("daily");
  expect(names()).not.toContain("Daily journal");
  expect(names()).not.toContain("Weekly journal");
  await f.render("Note source").change("journals");
  expect(names()).toEqual(expect.arrayContaining(["Daily journal", "Weekly journal"]));
  expect(f.plugin.resetNoteCache).toHaveBeenCalledTimes(2);
  expect(configuration(f.plugin.data)).toMatchObject({ noteSource: "journals", journalName: "Personal", weeklyJournalName: "Weekly" });
  await f.render("Enable Weekly Tasks").change(false);
  expect(names()).toContain("Daily journal");
  expect(names()).not.toContain("Weekly journal");
});

it("keeps the previous Clock placement on upgrade and indexes independent Day settings", async () => {
  const fresh = configuration(null);
  expect(fresh.nowNext).toEqual({ circle: true, vertical: true, blocks: true });
  expect(fresh.nowNextPosition).toBe("above");
  const f = fixture({ schema: 9 });
  expect(f.plugin.data.nowNext).toEqual({ circle: true, vertical: false, blocks: false });
  expect(f.plugin.data.nowNextPosition).toBe("below");
  await f.render("Now and Next in Clock").change(false);
  await f.render("Now and Next in Blocks").change(true);
  await f.render("Now and Next in Vertical").change(true);
  await f.render("Now and Next position").change("above");
  const saved = configuration(f.plugin.data);
  expect(saved.nowNext).toEqual({ circle: false, vertical: true, blocks: true });
  expect(saved.nowNextPosition).toBe("above");
  expect(f.plugin.persist).toHaveBeenCalledTimes(4);
  expect(configuration({ nowNext: { blocks: "false", circle: false, extra: 2 }, nowNextPosition: "bad" }))
    .toMatchObject({ nowNext: { circle: false, vertical: false, blocks: false }, nowNextPosition: "below" });
});

it("saves the Now shortcuts independently without enabling the activity timer", async () => {
  const f = fixture({ activityTimerEnabled: false });
  const before = configuration(f.plugin.data);
  expect(before).toMatchObject({ showNowFocusButton: true, showNowActivityTimer: true });
  await f.render("Enable Focus Timer button on Now").change(false);
  expect(configuration(f.plugin.data)).toEqual({ ...before, showNowFocusButton: false });
  await f.render("Show Activity Timer button in Now").change(false);
  expect(configuration(f.plugin.data)).toEqual({ ...before, showNowFocusButton: false, showNowActivityTimer: false });
  await f.render("Enable Focus Timer button on Now").change(true);
  expect(configuration(f.plugin.data)).toEqual({ ...before, showNowActivityTimer: false });
  expect(f.plugin.persist).toHaveBeenCalledTimes(3);
});
