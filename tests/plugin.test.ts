vi.mock("obsidian-daily-notes-interface", () => ({}));
vi.mock("../src/integrations/weekly-notes", async original => ({ ...await original<typeof import("../src/integrations/weekly-notes")>(), weeklyNote: vi.fn() }));
import { weeklyNote } from "../src/integrations/weekly-notes";
import { beforeEach, expect, it, vi } from "vitest";
const menuState = vi.hoisted(() => ({ actions: new Map<string, () => void>(), point: {} }));
vi.mock("obsidian", () => ({ addIcon: vi.fn(), removeIcon: vi.fn(), Platform: { isMobile: true }, Plugin: class {}, Modal: class {}, Notice: vi.fn(), TFile: class {}, Menu: class {
  addItem(build: (item: any) => void) {
    let title = "";
    const item = { setTitle(value: string) { title = value; return item; }, setIcon() { return item; }, onClick(fn: () => void) { menuState.actions.set(title, fn); return item; } };
    build(item); return this;
  }
  addSeparator() { return this; }
  showAtPosition(point: unknown) { menuState.point = point as object; }
} }));
vi.mock("../src/ui/view", () => ({ TaskTimeView: class {}, VIEW_TYPE: "tasktime-view" }));
vi.mock("../src/ui/settings", () => ({ TaskTimeSettingTab: class { update = vi.fn(); } }));
vi.mock("../src/ui/modal", () => ({ ActivityModal: class {} }));
vi.mock("../src/integrations/daily", () => ({ findDailyNote: vi.fn(), createNoteFor: vi.fn(), invalidateDailyNotes: vi.fn() }));
vi.mock("../src/ui/confirm-note", () => ({ confirmDailyNoteCreation: vi.fn() }));
vi.mock("../src/ui/confirm-action", () => ({ confirmAction: vi.fn() }));
import TaskTimePlugin from "../src/main";
import { TaskService } from "../src/application/task-service";
import { bindPaste } from "../src/ui/calendar/block-clipboard";
import { TaskTimeView } from "../src/ui/view";
import { configuration } from "../src/core/config";
import { findDailyNote, createNoteFor } from "../src/integrations/daily";
import { confirmAction } from "../src/ui/confirm-action";
import { confirmDailyNoteCreation } from "../src/ui/confirm-note";
const sunday = "2026-12-06", saturday = "2026-12-05";
const original = "# Daily\n## TaskTime\n- [ ] 09:00 - 10:00 Work #priority/high 📅 2026-12-06\n  - [ ] Child\nAfterword\n";
function fixture() {
  const notes = new Map([[sunday, original]]);
  const plugin = new TaskTimePlugin({} as never, {} as never);
  plugin.data = configuration({ noteSource: "journals", journalName: "Personal" });
  const file = (path: string) => ({ path }) as never;
  vi.mocked(findDailyNote).mockImplementation(async (day) => notes.has(day) ? file(day) : null);
  vi.mocked(createNoteFor).mockImplementation(async (day) => { notes.set(day, "# Created by Journals\n"); return file(day); });
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(true);
  vi.mocked(weeklyNote).mockImplementation(async (start, _context, create) => {
    const path = `week:${start}`;
    if (!notes.has(path) && create) notes.set(path, "# Weekly\n");
    return notes.has(path) ? file(path) : null;
  });
  const process = vi.fn(async (f: { path: string }, transform: (text: string) => string) => { const next = transform(notes.get(f.path)!); notes.set(f.path, next); return next; });
  Object.assign(plugin, { app: { vault: { read: async (f: { path: string }) => notes.get(f.path), process }, workspace: { getLeavesOfType: () => [] } }, saveData: vi.fn(async () => {}) });
  return { plugin, notes, process };
}
beforeEach(() => vi.clearAllMocks());
it("rebuilds from notes without writes and persists configuration only", async () => {
  const { plugin, process } = fixture();
  await plugin.syncDay(sunday);
  expect(plugin.getPlan(sunday)).toHaveLength(1);
  expect(process).not.toHaveBeenCalled();
  await plugin.persist();
  expect(plugin.saveData).toHaveBeenCalledWith(configuration(plugin.data));
  expect(Object.keys(vi.mocked(plugin.saveData).mock.calls[0][0])).not.toContain("tasks");
});
it("confirms a missing destination and uses interactive Journals creation before moving", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  const id = plugin.getPlan(sunday)[0].id;
  expect(await plugin.moveActivityToDay(sunday, id, saturday, 600, 60)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledWith(plugin.app, saturday, "Personal");
  expect(createNoteFor).toHaveBeenCalledWith(saturday, expect.anything(), true);
  expect(notes.get(saturday)).toContain("10:00 - 11:00 Work #priority/high 📅 2026-12-06\n  - [ ] Child");
  expect(notes.get(sunday)).toBe("# Daily\n## TaskTime\nAfterword\n");
});
it("cancels a move without creating a note or changing the source", async () => {
  const { plugin, notes, process } = fixture();
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(false);
  await plugin.syncDay(sunday);
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(false);
  expect(createNoteFor).not.toHaveBeenCalled(); expect(process).not.toHaveBeenCalled();
  expect(notes.get(sunday)).toBe(original);
});
it("does not create missing notes during refresh, and confirms explicit additions", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(saturday); await plugin.syncAll();
  expect(createNoteFor).not.toHaveBeenCalled(); expect(confirmDailyNoteCreation).not.toHaveBeenCalled();
  expect(await plugin.addActivity(saturday, { name: "New", start: 600, duration: 30 })).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledTimes(1);
  expect(notes.get(saturday)).toContain("10:00 - 10:30 New");
});
it("refuses stale task edits and preserves external changes", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  const a = plugin.getPlan(sunday)[0];
  notes.set(sunday, original.replace("Work", "Edited externally"));
  expect(await plugin.saveActivityEdit(sunday, sunday, { ...a, name: "Lost update" })).toBe(false);
  expect(notes.get(sunday)).toContain("Edited externally");
});
it("rechecks destination overlaps after the creation dialog", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  vi.mocked(confirmDailyNoteCreation).mockImplementation(async () => { notes.set(saturday, "## TaskTime\n- [ ] 10:00 - 11:00 Occupied\n"); return true; });
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(false);
  expect(notes.get(sunday)).toBe(original); expect(createNoteFor).not.toHaveBeenCalled();
});
it("rolls back the destination if removing the source fails", async () => {
  const { plugin, notes, process } = fixture(); await plugin.syncDay(sunday);
  notes.set(saturday, "# Existing\n");
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, fn) => { if (file.path === sunday) throw new Error("Write failed"); return normal(file, fn); });
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(false);
  expect(notes.get(sunday)).toBe(original); expect(notes.get(saturday)).toBe("# Existing\n");
});
it("aborts a write when the note changes inside vault.process", async () => {
  const { plugin, notes, process } = fixture(); await plugin.syncDay(sunday);
  const normal = process.getMockImplementation()!;
  process.mockImplementationOnce(async (file, fn) => { notes.set(file.path, original + "External text\n"); return normal(file, fn); });
  expect(await plugin.deleteActivity(sunday, plugin.getPlan(sunday)[0].id)).toBe(false);
  expect(notes.get(sunday)).toBe(original + "External text\n");
});
it("completes and deletes directly in Markdown without a backlog or logbook", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  expect(await plugin.markBlockDone(sunday, plugin.getPlan(sunday)[0].id, true)).toBe(true);
  expect(notes.get(sunday)).toContain("- [x] 09:00");
  expect(await plugin.deleteActivity(sunday, plugin.getPlan(sunday)[0].id)).toBe(true);
  expect(plugin.getPlan(sunday)).toEqual([]); expect(notes.get(sunday)).not.toContain("Child");
});
it("keeps weekly calendar drags within the selected week", async () => {
  const { plugin, process } = fixture(); await plugin.syncDay(sunday);
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, "2026-12-07", 600, 60)).toBe(false);
  expect(process).not.toHaveBeenCalled();
});

it("preserves external edits if a cross-day rollback can no longer restore exactly", async () => {
  const { plugin, notes, process } = fixture(); await plugin.syncDay(sunday);
  notes.set(saturday, "# Existing\n");
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, fn) => {
    if (file.path === sunday) { notes.set(saturday, notes.get(saturday)! + "External edit\n"); throw new Error("Source failed"); }
    return normal(file, fn);
  });
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(false);
  expect(notes.get(sunday)).toBe(original);
  expect(notes.get(saturday)).toContain("External edit");
});

function upgradeFixture(failArchive = false) {
  const { plugin } = fixture();
  const archives = new Map<string, string>();
  const old = { ...configuration(null), tasks: [{ id: "old", title: "Plugin-only task" }] };
  const events: string[] = [];
  Object.assign(plugin, {
    loadData: vi.fn(async () => old),
    saveData: vi.fn(async () => { events.push("config"); }),
    registerEditorExtension: vi.fn(), registerMarkdownPostProcessor: vi.fn(),
    registerView: vi.fn(), addRibbonIcon: vi.fn(), addCommand: vi.fn(), addSettingTab: vi.fn(), registerEvent: vi.fn(),
  });
  Object.assign(plugin.app.vault, {
    adapter: { exists: async (path: string) => archives.has(path), read: async (path: string) => archives.get(path) },
    create: vi.fn(async (path: string, text: string) => { if (failArchive) throw new Error("Archive failed"); archives.set(path, text); events.push("archive"); }),
    on: vi.fn(),
  });
  Object.assign(plugin.app.workspace, { onLayoutReady: vi.fn() });
  return { plugin, archives, events };
}
it("upgrades Month preferences once without touching any notes", async () => {
  const { plugin, events, archives } = upgradeFixture();
  const saved = {
    schemaVersion: 9, continuousMonthAgenda: true, showMonthWeeks: false, excludeMonthBlockWeekends: true,
    blockDurations: { day: 15, week: 30, month: 10 }, hideTimeBlocks: { day: true, month: true },
    timeBlockCalculationRanges: { month: "full-day" }, noteHeading: "My plan",
  };
  vi.mocked(plugin.loadData).mockResolvedValue(saved);
  await plugin.onload();
  expect(events).toEqual(["config"]);
  expect(archives.size).toBe(0);
  expect(plugin.app.vault.create).not.toHaveBeenCalled();
  const migrated = vi.mocked(plugin.saveData).mock.calls[0][0];
  expect(migrated).toMatchObject({
    cycleEnabled: true, cyclePeriod: "month", cyclePanelMode: "tasks", cycleLayout: "calendar",
    continuousCycleAgenda: true, hideCycleWeekNumbers: true, excludeCycleWeekends: true,
    cycleRange: "full-day", cycleBlockDuration: 10, showCycleBlocks: false, noteHeading: "My plan",
    hideTimeBlocks: { day: true }, blockDurations: { day: 15, week: 30 },
  });
  for (const key of ["continuousMonthAgenda", "showMonthWeeks", "excludeMonthBlockWeekends",
    "blockDurations.month", "timeBlockCalculationRanges.month", "hideTimeBlocks.month"]) {
    expect(migrated).not.toHaveProperty(key);
  }
  const next = upgradeFixture();
  vi.mocked(next.plugin.loadData).mockResolvedValue(JSON.parse(JSON.stringify(migrated)));
  await next.plugin.onload();
  expect(next.events).toEqual([]);
  expect(next.plugin.data).toEqual(migrated);
});

it("archives legacy data before replacing it with configuration, without overwriting an existing note", async () => {
  const { plugin, archives, events } = upgradeFixture();
  archives.set("TaskTime legacy recovery.md", "Existing user note");
  await plugin.onload();
  expect(events).toEqual(["archive", "config"]);
  expect(archives.get("TaskTime legacy recovery.md")).toBe("Existing user note");
  expect(archives.get("TaskTime legacy recovery 2.md")).toContain("Plugin-only task");
  expect(plugin.saveData).toHaveBeenCalledWith(configuration(null));
});
it("does not discard the old database if the recovery archive fails", async () => {
  const { plugin } = upgradeFixture(true);
  await expect(plugin.onload()).rejects.toThrow("Archive failed");
  expect(plugin.saveData).not.toHaveBeenCalled();
});

it("opens a main tab alongside the sidebar and reuses it on subsequent requests", async () => {
  const { plugin } = fixture();
  const rootSplit = {}, rightSplit = {}, leftSplit = {};
  const sidebar = { getRoot: () => rightSplit };
  const pane = { getRoot: () => rootSplit, setViewState: vi.fn(async () => {}) };
  const getLeavesOfType = vi.fn().mockReturnValue([sidebar]);
  const getLeaf = vi.fn(() => pane), revealLeaf = vi.fn(async () => {});
  Object.assign(plugin.app.workspace, { rootSplit, rightSplit, leftSplit, getLeavesOfType, getLeaf, revealLeaf });
  await plugin.openInMainPane();
  expect(getLeaf).toHaveBeenCalledWith("tab");
  expect(pane.setViewState).toHaveBeenCalledWith({ type: "tasktime-view", active: true });
  expect(revealLeaf).toHaveBeenLastCalledWith(pane);
  getLeavesOfType.mockReturnValue([sidebar, pane]);
  await plugin.openInMainPane();
  expect(getLeaf).toHaveBeenCalledTimes(1);
  expect(pane.setViewState).toHaveBeenCalledTimes(1);
});
it("still opens the sidebar when only a main-pane planner exists", async () => {
  const { plugin } = fixture();
  const rootSplit = {}, rightSplit = {}, leftSplit = {};
  const pane = { getRoot: () => rootSplit };
  const sidebar = { getRoot: () => rightSplit, setViewState: vi.fn(async () => {}) };
  const getRightLeaf = vi.fn(() => sidebar), revealLeaf = vi.fn(async () => {});
  Object.assign(plugin.app.workspace, { rootSplit, rightSplit, leftSplit, getLeavesOfType: () => [pane], getRightLeaf, revealLeaf });
  await (plugin as unknown as { activateView(): Promise<void> }).activateView();
  expect(getRightLeaf).toHaveBeenCalledWith(false);
  expect(sidebar.setViewState).toHaveBeenCalledWith({ type: "tasktime-view", active: false });
  expect(revealLeaf).toHaveBeenCalledWith(sidebar);
});

it("toggles a nested checklist in Markdown without completing its parent or saving task JSON", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  const parent = plugin.getPlan(sunday)[0];
  expect(parent.children).toMatchObject([{ text: "Child", checked: false }]);
  expect(await plugin.markChildDone(sunday, parent.id, parent.children![0].line, true)).toBe(true);
  expect(notes.get(sunday)).toBe(original.replace("  - [ ] Child", "  - [x] Child"));
  expect(plugin.getPlan(sunday)[0].done).toBe(false);
  expect(plugin.saveData).not.toHaveBeenCalled();
  const updated = plugin.getPlan(sunday)[0];
  expect(await plugin.markChildDone(sunday, updated.id, updated.children![0].line, false)).toBe(true);
  expect(notes.get(sunday)).toBe(original);
});
it("rejects a stale child toggle instead of overwriting a note edit", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  const parent = plugin.getPlan(sunday)[0];
  notes.set(sunday, original.replace("Child", "Edited externally"));
  expect(await plugin.markChildDone(sunday, parent.id, parent.children![0].line, true)).toBe(false);
  expect(notes.get(sunday)).toContain("- [ ] Edited externally");
});

it("reads untimed Daily Note checkboxes as all-day, excluding child and fenced tasks", async () => {
  const { plugin, notes } = fixture();
  notes.set(sunday, "---\nlabel: test\n---\n## Tasks\n- [ ] Untimed #priority/high\n  - [ ] Child\n```md\n- [ ] Example\n```\n" + original);
  await plugin.syncDay(sunday);
  expect(plugin.getPlan(sunday)).toHaveLength(1);
  expect(plugin.getAllDay(sunday)).toMatchObject([{ name: "Untimed #priority/high", allDay: true, children: [{ text: "Child" }] }]);
  const all = plugin.getAllDay(sunday)[0];
  expect(await plugin.markBlockDone(sunday, all.id, true)).toBe(true);
  expect(notes.get(sunday)).toContain("- [x] Untimed #priority/high");
});
it("moves all-day tasks between notes with confirmation, keeping children and no time range", async () => {
  const { plugin, notes } = fixture(); notes.set(sunday, "## Tasks\n- [ ] Untimed\n  - [ ] Child\n");
  await plugin.syncDay(sunday);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, saturday)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledOnce();
  expect(notes.get(saturday)).toContain("- [ ] Untimed\n  - [ ] Child");
  expect(plugin.getAllDay(saturday)).toHaveLength(1); expect(plugin.getPlan(saturday)).toEqual([]);
  expect(notes.get(sunday)).not.toContain("Untimed");
});
it("schedules an all-day task at its dropped date and time and keeps nested text", async () => {
  const { plugin, notes } = fixture(); notes.set(sunday, "## Tasks\n- [ ] Untimed 📅 2026-12-06\n  - [ ] Child\n");
  await plugin.syncDay(sunday);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, saturday, 600, 30)).toBe(true);
  expect(notes.get(saturday)).toContain("- [ ] 10:00 - 10:30 Untimed 📅 2026-12-06\n  - [ ] Child");
  expect(plugin.getPlan(saturday)).toHaveLength(1); expect(plugin.getAllDay(saturday)).toEqual([]);
  expect(plugin.saveData).not.toHaveBeenCalled();
});
it("rejects occupied time slots and canceled note creation without losing an all-day task", async () => {
  const { plugin, notes } = fixture(); notes.set(sunday, original + "\n- [ ] Untimed\n");
  await plugin.syncDay(sunday); const task = plugin.getAllDay(sunday)[0];
  expect(await plugin.moveAllDay(sunday, task.id, sunday, 550, 30)).toBe(false);
  expect(notes.get(sunday)).toContain("- [ ] Untimed");
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(false);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, saturday, 600, 30)).toBe(false);
  expect(notes.get(sunday)).toContain("- [ ] Untimed"); expect(createNoteFor).not.toHaveBeenCalled();
});

it("schedules an all-day entry from another heading into the configured section of the same note", async () => {
  const { plugin, notes } = fixture();
  notes.set(sunday, "## Tasks\n- [ ] Untimed\n  - [ ] Child\nKeep this prose\n\n## TaskTime\n- [ ] 09:00 - 10:00 Existing\n");
  await plugin.syncDay(sunday);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, sunday, 600, 30)).toBe(true);
  expect(plugin.getAllDay(sunday)).toEqual([]);
  expect(plugin.getPlan(sunday).map((item) => item.name)).toEqual(["Existing", "Untimed"]);
  expect(notes.get(sunday)).toContain("## Tasks\nKeep this prose");
  expect(notes.get(sunday)).toContain("10:00 - 10:30 Untimed\n  - [ ] Child");
});
it("creates a schedule heading when scheduling an all-day task in a note without one", async () => {
  const { plugin, notes } = fixture(); notes.set(sunday, "# Journal\n- [ ] Untimed\n");
  await plugin.syncDay(sunday);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, sunday, 1000, 30)).toBe(true);
  expect(plugin.getPlan(sunday)).toMatchObject([{ name: "Untimed", start: 1000, duration: 30 }]);
  expect(notes.get(sunday)).toContain("## TaskTime");
});
it("rolls back the destination if removing an all-day source fails", async () => {
  const { plugin, notes, process } = fixture();
  notes.set(sunday, "## Tasks\n- [ ] Untimed\n"); notes.set(saturday, "# Existing\n");
  await plugin.syncDay(sunday);
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, fn) => { if (file.path === sunday) throw new Error("Source failed"); return normal(file, fn); });
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, saturday, 600, 30)).toBe(false);
  expect(notes.get(saturday)).toBe("# Existing\n"); expect(notes.get(sunday)).toContain("- [ ] Untimed");
});

it("removes only the time range when returning a completed task to all-day", async () => {
  const { plugin, notes } = fixture();
  const text = "## TaskTime\r\n* [X] #task 4:20 PM – 5:50 PM Work #priority/medium 📅 2026-12-06 ^work\r\n  - [ ] Child\r\n  - Reference\r\n";
  notes.set(sunday, text); await plugin.syncDay(sunday);
  expect(await plugin.moveTimedToAllDay(sunday, plugin.getPlan(sunday)[0].id, sunday)).toBe(true);
  expect(notes.get(sunday)).toBe(text.replace("4:20 PM – 5:50 PM ", ""));
  expect(plugin.getPlan(sunday)).toEqual([]);
  expect(plugin.getAllDay(sunday)).toMatchObject([{ done: true, children: [{ text: "Child", checked: false }, { text: "Reference" }] }]);
  expect(plugin.saveData).not.toHaveBeenCalled();
});
it("converts timed tasks across days with confirmation and keeps the child checklist", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  expect(await plugin.moveTimedToAllDay(sunday, plugin.getPlan(sunday)[0].id, saturday)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledOnce();
  expect(notes.get(saturday)).toContain("- [ ] Work #priority/high 📅 2026-12-06\n  - [ ] Child");
  expect(plugin.getPlan(saturday)).toEqual([]); expect(plugin.getAllDay(saturday)).toHaveLength(1);
  expect(notes.get(sunday)).not.toContain("Work");
});
it("preserves the timed source when conversion note creation is canceled", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(false);
  expect(await plugin.moveTimedToAllDay(sunday, plugin.getPlan(sunday)[0].id, saturday)).toBe(false);
  expect(notes.get(sunday)).toBe(original); expect(createNoteFor).not.toHaveBeenCalled();
});
it("adds a checkbox when a plain timed bullet becomes an all-day task", async () => {
  const { plugin, notes } = fixture(); notes.set(sunday, "## TaskTime\n- 09:00 - 10:00 Work #tag\n");
  plugin.data.timedTaskFormat = "bullet";
  await plugin.syncDay(sunday);
  expect(await plugin.moveTimedToAllDay(sunday, plugin.getPlan(sunday)[0].id, sunday)).toBe(true);
  expect(notes.get(sunday)).toBe("## TaskTime\n- [ ] Work #tag\n");
});

it("creates untimed list tasks as plain checkboxes, with no time range or task JSON", async () => {
  const { plugin, notes } = fixture();
  expect(await plugin.addActivity(saturday, { name: "New list task #priority/high", allDay: true, start: 0, duration: 0 })).toBe(true);
  expect(notes.get(saturday)).toContain("- [ ] New list task #priority/high");
  expect(notes.get(saturday)).not.toContain("00:00");
  expect(plugin.getAllDay(saturday)).toHaveLength(1); expect(plugin.getPlan(saturday)).toEqual([]);
  expect(confirmDailyNoteCreation).toHaveBeenCalledOnce(); expect(plugin.saveData).not.toHaveBeenCalled();
});

it("offers task actions for the correct date without changing the source until selected", () => {
  const { plugin } = fixture(); menuState.actions.clear();
  const convert = vi.spyOn(plugin, "moveTimedToAllDay").mockResolvedValue(true);
  const complete = vi.spyOn(plugin, "markBlockDone").mockResolvedValue(true);
  const open = vi.spyOn(plugin, "openDailyNote").mockResolvedValue();
  const task = { id: "task", name: "Work", start: 540, duration: 30 };
  plugin.showTaskMenu({ x: 30, y: 40 }, saturday, task);
  expect(convert).not.toHaveBeenCalled();
  expect(menuState.point).toEqual({ x: 30, y: 40 });
  menuState.actions.get("Move to all-day")!();
  expect(convert).toHaveBeenCalledWith(saturday, "task", saturday);
  menuState.actions.get("Mark complete")!();
  expect(complete).toHaveBeenCalledWith(saturday, "task", true);
  menuState.actions.get("Open Daily Note")!(); expect(open).toHaveBeenCalledWith(saturday);
  menuState.actions.clear(); plugin.showTaskMenu({ x: 0, y: 0 }, saturday, { ...task, allDay: true });
  expect(menuState.actions.has("Schedule…")).toBe(true);
  expect(menuState.actions.has("Move to all-day")).toBe(false);
});
it("opens the existing Daily Note without creating one for an empty date", async () => {
  const { plugin } = fixture();
  const open = vi.fn(async () => {}); Object.assign(plugin.app.workspace, { openLinkText: open });
  await plugin.openDailyNote(sunday);
  expect(open).toHaveBeenCalledWith(sunday, "", false);
  await plugin.openDailyNote(saturday);
  expect(open).toHaveBeenCalledTimes(1); expect(createNoteFor).not.toHaveBeenCalled();
});

it("allows editor moves outside the displayed week with missing-note confirmation", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  const task = plugin.getPlan(sunday)[0];
  expect(await plugin.saveActivityEdit(sunday, "2027-01-20", task)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledWith(plugin.app, "2027-01-20", "Personal");
  expect(notes.get("2027-01-20")).toContain("09:00 - 10:00 Work");
  expect(notes.get(sunday)).not.toContain("09:00");
});

it("loads a month-sized date batch without creating missing notes or writing tasks", async () => {
  const { plugin, process } = fixture();
  const days = Array.from({ length: 31 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
  await plugin.syncDays(days);
  expect(plugin.getPlan(sunday)).toHaveLength(1);
  expect(createNoteFor).not.toHaveBeenCalled();
  expect(confirmDailyNoteCreation).not.toHaveBeenCalled();
  expect(process).not.toHaveBeenCalled();
});

it("moves a timed task across month weeks with its time, tags and children intact", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  expect(await plugin.moveTaskToDate(sunday, plugin.getPlan(sunday)[0].id, "2026-12-22")).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledWith(plugin.app, "2026-12-22", "Personal");
  expect(notes.get("2026-12-22")).toContain("09:00 - 10:00 Work #priority/high 📅 2026-12-06\n  - [ ] Child");
  expect(notes.get(sunday)).not.toContain("Work");
});
it("leaves a monthly drag unchanged when note creation is canceled or the time is occupied", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  const id = plugin.getPlan(sunday)[0].id;
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(false);
  expect(await plugin.moveTaskToDate(sunday, id, "2026-12-22")).toBe(false);
  expect(notes.get(sunday)).toBe(original);
  notes.set("2026-12-22", "## TaskTime\n- [ ] 09:30 - 10:30 Busy\n");
  expect(await plugin.moveTaskToDate(sunday, id, "2026-12-22")).toBe(false);
  expect(notes.get(sunday)).toBe(original);
});
it("keeps monthly all-day moves untimed", async () => {
  const { plugin, notes } = fixture(); notes.set(sunday, "- [ ] Read #tag\n  - [ ] Child\n");
  await plugin.syncDay(sunday);
  expect(await plugin.moveTaskToDate(sunday, plugin.getAllDay(sunday)[0].id, "2026-12-22")).toBe(true);
  expect(notes.get("2026-12-22")).toContain("- [ ] Read #tag\n  - [ ] Child");
});

it("converts a Month timed task to all-day across weeks, keeping tags and children", async () => {
  const { plugin, notes } = fixture(); await plugin.syncDay(sunday);
  expect(await plugin.moveTimedToAllDay(sunday, plugin.getPlan(sunday)[0].id, "2026-12-22", true)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledWith(plugin.app, "2026-12-22", "Personal");
  expect(notes.get("2026-12-22")).toContain("- [ ] Work #priority/high 📅 2026-12-06\n  - [ ] Child");
  expect(notes.get("2026-12-22")).not.toContain("09:00");
});

const weeklyStart = "2026-12-07";
const weeklyText = "# Weekly\n## Tasks\n- [ ] Plan launch 📅 2026-12-09 #priority/high\n  - [ ] Brief team\n- [ ] Undated task\n## Other\n- [ ] Leave alone\n";
async function weeklyFixture() {
  const f = fixture();
  f.plugin.data = configuration({ ...f.plugin.data, weeklyTasksEnabled: true, weeklyJournalName: "Weekly", weeklyTaskHeading: "Tasks" });
  f.notes.set(`week:${weeklyStart}`, weeklyText);
  f.notes.set(weeklyStart, original);
  await f.plugin.syncDays([weeklyStart]);
  return f;
}
it("reads only weekly-heading tasks, with dated and undated tasks remaining in the weekly list", async () => {
  const { plugin, process } = await weeklyFixture();
  expect(plugin.getWeeklyTasks(weeklyStart).map(t => t.name)).toEqual(["Plan launch 📅 2026-12-09 #priority/high", "Undated task"]);
  expect(plugin.getPlan("2026-12-09")).toEqual([]);
  expect(process).not.toHaveBeenCalled();
  expect(confirmDailyNoteCreation).not.toHaveBeenCalled();
});
it("schedules weekly tasks into a missing daily note, preserving child content and date metadata", async () => {
  const { plugin, notes } = await weeklyFixture();
  const task = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.moveAllDay(`weekly:${weeklyStart}`, task.id, "2026-12-09", 600, 45)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledWith(plugin.app, "2026-12-09", "Personal");
  expect(notes.get("2026-12-09")).toContain("10:00 - 10:45 Plan launch 📅 2026-12-09 #priority/high\n  - [ ] Brief team");
  expect(notes.get(`week:${weeklyStart}`)).not.toContain("Plan launch");
  expect(notes.get(`week:${weeklyStart}`)).toContain("Leave alone");
});
it("returns a timed daily task to a missing weekly note with confirmation and no time range", async () => {
  const { plugin, notes } = await weeklyFixture();
  notes.delete(`week:${weeklyStart}`);
  expect(await plugin.moveTimedToAllDay(weeklyStart, plugin.getPlan(weeklyStart)[0].id, `weekly:${weeklyStart}`)).toBe(true);
  expect(confirmDailyNoteCreation).toHaveBeenCalledWith(plugin.app, weeklyStart, "Weekly", "weekly");
  expect(notes.get(`week:${weeklyStart}`)).toContain("## Tasks\n- [ ] Work #priority/high 📅 2026-12-06\n  - [ ] Child");
  expect(notes.get(weeklyStart)).not.toContain("Work");
});
it("cancels weekly transfers without writes when creation is declined", async () => {
  const { plugin, notes, process } = await weeklyFixture();
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(false);
  expect(await plugin.transferWeekly(weeklyStart, true, plugin.getWeeklyTasks(weeklyStart)[0].id, "2026-12-10")).toBe(false);
  expect(notes.get(`week:${weeklyStart}`)).toBe(weeklyText);
  expect(process).not.toHaveBeenCalled();
});
it("rejects weekly transfers outside the week, into occupied times, after edits, or when disabled", async () => {
  const { plugin, notes, process } = await weeklyFixture();
  const id = plugin.getWeeklyTasks(weeklyStart)[0].id;
  expect(await plugin.transferWeekly(weeklyStart, true, id, "2026-12-14")).toBe(false);
  expect(await plugin.transferWeekly(weeklyStart, true, id, weeklyStart, { start: 540, duration: 30 })).toBe(false);
  notes.set(`week:${weeklyStart}`, weeklyText.replace("Plan launch", "Changed"));
  expect(await plugin.transferWeekly(weeklyStart, true, id, weeklyStart)).toBe(false);
  plugin.data.weeklyTasksEnabled = false;
  expect(await plugin.transferWeekly(weeklyStart, false, plugin.getPlan(weeklyStart)[0].id, weeklyStart)).toBe(false);
  expect(process).not.toHaveBeenCalled();
});
it("rolls back the weekly transfer destination when source removal fails", async () => {
  const { plugin, notes, process } = await weeklyFixture();
  const targetBefore = notes.get(weeklyStart);
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, transform) => {
    if (file.path === `week:${weeklyStart}`) throw new Error("Source write failed");
    return normal(file, transform);
  });
  expect(await plugin.transferWeekly(weeklyStart, true, plugin.getWeeklyTasks(weeklyStart)[0].id, weeklyStart)).toBe(false);
  expect(notes.get(weeklyStart)).toBe(targetBefore);
  expect(notes.get(`week:${weeklyStart}`)).toBe(weeklyText);
});
it("completes weekly parents and children without persisting task data", async () => {
  const { plugin, notes } = await weeklyFixture();
  await plugin.markWeeklyDone(weeklyStart, plugin.getWeeklyTasks(weeklyStart)[0].id, true, 1);
  expect(notes.get(`week:${weeklyStart}`)).toContain("  - [x] Brief team");
  await plugin.markWeeklyDone(weeklyStart, plugin.getWeeklyTasks(weeklyStart)[0].id, true);
  expect(notes.get(`week:${weeklyStart}`)).toContain("- [x] Plan launch");
  await plugin.persist();
  expect(plugin.saveData).toHaveBeenCalledWith(configuration(plugin.data));
  expect(JSON.stringify(vi.mocked(plugin.saveData).mock.lastCall)).not.toContain("Plan launch");
});

it("allows moving a Weekly Task across weeks from the Cycle grid without changing Week rules", async () => {
  const { plugin, notes } = await weeklyFixture();
  plugin.data.cycleEnabled = true;
  const id = plugin.getWeeklyTasks(weeklyStart)[0].id;
  const destination = "2026-12-22";
  notes.set(destination, "# Other content");
  expect(await plugin.transferWeekly(weeklyStart, true, id, destination)).toBe(false);
  expect(await plugin.moveTaskToDate("weekly:" + weeklyStart, id, destination)).toBe(true);
  expect(notes.get(destination)).toContain("Brief team");
  expect(notes.get(destination)).toContain("#priority/high");
  expect(notes.get("week:" + weeklyStart)).not.toContain("Plan launch");
});
it("moves weekly tasks to a day's all-day list and daily all-day tasks back", async () => {
  const { plugin, notes } = await weeklyFixture();
  const id = plugin.getWeeklyTasks(weeklyStart)[1].id;
  expect(await plugin.moveAllDay(`weekly:${weeklyStart}`, id, weeklyStart)).toBe(true);
  const daily = plugin.getAllDay(weeklyStart).find(task => task.name === "Undated task")!;
  expect(notes.get(weeklyStart)).toContain("- [ ] Undated task");
  expect(await plugin.moveAllDay(weeklyStart, daily.id, `weekly:${weeklyStart}`)).toBe(true);
  expect(notes.get(weeklyStart)).not.toContain("Undated task");
  expect(plugin.getWeeklyTasks(weeklyStart).filter(task => task.name === "Undated task")).toHaveLength(1);
});
it("never overwrites a destination edit made during a failed weekly transfer", async () => {
  const { plugin, notes, process } = await weeklyFixture();
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, transform) => {
    if (file.path === `week:${weeklyStart}`) {
      notes.set(weeklyStart, notes.get(weeklyStart)! + "External edit\n");
      throw new Error("Source removal failed");
    }
    return normal(file, transform);
  });
  expect(await plugin.transferWeekly(weeklyStart, true, plugin.getWeeklyTasks(weeklyStart)[0].id, weeklyStart)).toBe(false);
  expect(notes.get(weeklyStart)).toContain("External edit");
  expect(notes.get(`week:${weeklyStart}`)).toBe(weeklyText);
});
it("does not create or write weekly notes while integration is disabled", async () => {
  const { plugin, process } = fixture();
  await plugin.syncDays([weeklyStart]);
  expect(weeklyNote).not.toHaveBeenCalled();
  expect(process).not.toHaveBeenCalled();
  expect(plugin.getWeeklyTasks(weeklyStart)).toEqual([]);
});

it("adds weekly tasks under the configured heading with creation confirmation and no daily writes", async () => {
  const { plugin, notes } = await weeklyFixture();
  plugin.data.weeklyTaskHeading = "Weekly plan";
  notes.delete(`week:${weeklyStart}`);
  vi.mocked(confirmDailyNoteCreation).mockResolvedValueOnce(false);
  expect(await plugin.addWeeklyTask(weeklyStart, "New [[Project]] #priority/high")).toBe(false);
  expect(notes.has(`week:${weeklyStart}`)).toBe(false);
  expect(await plugin.addWeeklyTask(weeklyStart, "New [[Project]] #priority/high")).toBe(true);
  expect(notes.get(`week:${weeklyStart}`)).toContain("## Weekly plan\n- [ ] New [[Project]] #priority/high");
  expect(confirmDailyNoteCreation).toHaveBeenLastCalledWith(plugin.app, weeklyStart, "Weekly", "weekly");
  expect(notes.get(weeklyStart)).toBe(original);
  plugin.data.weeklyTasksEnabled = false;
  expect(await plugin.addWeeklyTask(weeklyStart, "Disabled")).toBe(false);
});
it("resolves weekly wiki links relative to the weekly source note", async () => {
  const { plugin } = await weeklyFixture();
  plugin.app.workspace.openLinkText = vi.fn(async () => {});
  await plugin.openTaskLink("Project#Scope", true, `weekly:${weeklyStart}`);
  expect(plugin.app.workspace.openLinkText).toHaveBeenCalledWith("Project#Scope", `week:${weeklyStart}`, true);
});
it("edits and deletes weekly tasks without altering daily notes or unrelated weekly sections", async () => {
  const { plugin, notes } = await weeklyFixture();
  const task = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.saveWeeklyTask(weeklyStart, { ...task, name: "Updated [[Project]] #priority/high", done: true })).toBe(true);
  expect(notes.get(`week:${weeklyStart}`)).toContain("- [x] Updated [[Project]] #priority/high\n  - [ ] Brief team");
  expect(notes.get(weeklyStart)).toBe(original);
  const edited = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.deleteWeeklyTask(weeklyStart, edited.id)).toBe(true);
  expect(notes.get(`week:${weeklyStart}`)).not.toContain("Brief team");
  expect(notes.get(`week:${weeklyStart}`)).toContain("## Other\n- [ ] Leave alone");
  expect(plugin.getWeeklyTasks(weeklyStart)).toHaveLength(1);
});
it("rejects stale weekly edits and deletes, and rejects mutations when weekly planning is disabled", async () => {
  const { plugin, notes, process } = await weeklyFixture();
  const task = plugin.getWeeklyTasks(weeklyStart)[0];
  notes.set(`week:${weeklyStart}`, weeklyText.replace("Plan launch", "External edit"));
  expect(await plugin.saveWeeklyTask(weeklyStart, { ...task, name: "Overwrite" })).toBe(false);
  expect(await plugin.deleteWeeklyTask(weeklyStart, task.id)).toBe(false);
  expect(process).not.toHaveBeenCalled();
  plugin.data.weeklyTasksEnabled = false;
  expect(await plugin.deleteWeeklyTask(weeklyStart, plugin.getWeeklyTasks(weeklyStart)[0]?.id ?? task.id)).toBe(false);
});

it("creates and edits nested daily tasks including a move to another note", async () => {
  const { plugin, notes } = fixture();
  expect(await plugin.addActivity(sunday, { name: "New", allDay: true, start: 0, duration: 0 }, "- [ ] First\n  - Detail\n- Bullet")).toBe(true);
  let task = plugin.getAllDay(sunday).find(task => task.name === "New")!;
  expect(task.children?.map(child => child.text)).toEqual(["First", "Detail", "Bullet"]);
  expect(await plugin.saveActivityEdit(sunday, saturday, task, "- [x] Updated\n- [[Project]]")).toBe(true);
  expect(notes.get(saturday)).toContain("- [ ] New\n    - [x] Updated\n    - [[Project]]");
  expect(notes.get(sunday)).not.toContain("First");
  task = plugin.getAllDay(saturday)[0];
  expect(await plugin.saveActivityEdit(saturday, saturday, task, "")).toBe(true);
  expect(plugin.getAllDay(saturday)[0].children).toEqual([]);
});
it("creates and edits weekly details, keeping other tasks and sections intact", async () => {
  const { plugin, notes } = await weeklyFixture();
  expect(await plugin.addWeeklyTask(weeklyStart, "New", "- [ ] Subtask\n- Bullet")).toBe(true);
  const task = plugin.getWeeklyTasks(weeklyStart).find(task => task.name === "New")!;
  expect(await plugin.saveWeeklyTask(weeklyStart, task, "- [x] Revised\n  - Nested")).toBe(true);
  expect(notes.get(`week:${weeklyStart}`)).toContain("- [ ] New\n    - [x] Revised\n      - Nested");
  expect(notes.get(`week:${weeklyStart}`)).toContain("## Other\n- [ ] Leave alone");
  expect(notes.get(weeklyStart)).toBe(original);
});
it("does not overwrite an externally edited checklist from a stale dialog", async () => {
  const { plugin, notes, process } = fixture(); await plugin.syncDay(sunday);
  const task = plugin.getPlan(sunday)[0];
  notes.set(sunday, original.replace("Child", "External child"));
  expect(await plugin.saveActivityEdit(sunday, sunday, task, "- Replacement")).toBe(false);
  expect(process).not.toHaveBeenCalled(); expect(notes.get(sunday)).toContain("External child");
});

it("registers palette destinations without opening panes during availability checks", async () => {
  const { plugin } = upgradeFixture(); await plugin.onload();
  const open = vi.spyOn(plugin, "openPlannerView").mockResolvedValue();
  const commands = vi.mocked(plugin.addCommand).mock.calls.map(([command]) => command).filter(command => command.id.startsWith("planner-"));
  expect(commands).toHaveLength(14);
  expect(commands.find(command => command.id === "planner-month")!.checkCallback!(true)).toBe(false);
  expect(commands.find(command => command.id === "planner-cycle-month")!.checkCallback!(false)).toBe(false);
  expect(commands.find(command => command.id === "planner-cycle")!.checkCallback!(false)).toBe(false);
  plugin.data.cycleEnabled = true;
  const ids = commands.map(command => command.id);
  expect(new Set(ids).size).toBe(14);
  expect(ids).toEqual(expect.arrayContaining(["planner-day-blocks", "planner-week-blocks", "planner-previous", "planner-next"]));
  for (const command of commands) expect(command.checkCallback!(true)).toBe(true);
  expect(open).not.toHaveBeenCalled();
  commands.find(command => command.id === "planner-month")!.checkCallback!(false);
  expect(open).toHaveBeenCalledWith("cycle-month");
  plugin.data.enableWeekHorizontal = false; plugin.data.showDayTimeline = false;
  expect(commands.find(command => command.id === "planner-week-horizontal")!.checkCallback!(true)).toBe(false);
  expect(commands.find(command => command.id === "planner-day-timeline")!.checkCallback!(false)).toBe(false);
  expect(open).toHaveBeenCalledTimes(1);
});
it("opens planner shortcuts in a sidebar even when a main planner is active", async () => {
  const { plugin } = fixture();
  const view = () => Object.assign(Object.create(TaskTimeView.prototype), { showPlanner: vi.fn() });
  const rootSplit = {}, rightSplit = {}, leftSplit = {};
  const sidebar = { view: view(), getRoot: () => leftSplit };
  const pane = { view: view(), getRoot: () => rootSplit };
  const fresh = { view: view(), setViewState: vi.fn(async () => {}) };
  const getLeavesOfType = vi.fn().mockReturnValue([pane, sidebar]);
  const getRightLeaf = vi.fn(() => fresh), getLeaf = vi.fn(), revealLeaf = vi.fn(async () => {});
  Object.assign(plugin.app.workspace, { rootSplit, rightSplit, leftSplit, getLeavesOfType, getActiveViewOfType: () => pane.view, getRightLeaf, getLeaf, revealLeaf });
  for (const target of ["week-list", "month"] as const) {
    await plugin.openPlannerView(target);
    expect(sidebar.view.showPlanner).toHaveBeenCalledWith(target);
    expect(revealLeaf).toHaveBeenLastCalledWith(sidebar);
  }
  expect(pane.view.showPlanner).not.toHaveBeenCalled();
  expect(getRightLeaf).not.toHaveBeenCalled();
  getLeavesOfType.mockReturnValue([pane]);
  await plugin.openPlannerView("day-clock");
  expect(getRightLeaf).toHaveBeenCalledWith(false);
  expect(fresh.setViewState).toHaveBeenCalledWith({ type: "tasktime-view", active: false });
  expect(revealLeaf).toHaveBeenLastCalledWith(fresh);
  expect(fresh.view.showPlanner).toHaveBeenCalledWith("day-clock");
  expect(getLeaf).not.toHaveBeenCalled();
  for (const target of ["today", "previous", "next"] as const) {
    await plugin.openPlannerView(target);
    expect(pane.view.showPlanner).toHaveBeenCalledWith(target);
  }
});

it("unloads without detaching planner leaves", () => {
  const { plugin } = fixture();
  const detachLeavesOfType = vi.fn();
  Object.assign(plugin.app.workspace, { detachLeavesOfType });
  plugin.onunload();
  expect(detachLeavesOfType).not.toHaveBeenCalled();
});

it("uses the destination heading preferences when moving tasks and adding weekly tasks", async () => {
  const { plugin, notes } = await weeklyFixture();
  plugin.data.dailyHeadingLevel = 3;
  plugin.data.dailyHeadingSeparator = true;
  plugin.data.weeklyHeadingLevel = 1;
  const task = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.moveAllDay(`weekly:${weeklyStart}`, task.id, "2026-12-09", 600, 45)).toBe(true);
  expect(notes.get("2026-12-09")).toContain("# Created by Journals\n\n---\n\n### TaskTime\n- [ ] 10:00");
  notes.set(`week:${weeklyStart}`, "# Weekly\n");
  expect(await plugin.addWeeklyTask(weeklyStart, "Prepare")).toBe(true);
  expect(notes.get(`week:${weeklyStart}`)).toBe("# Weekly\n\n# Tasks\n- [ ] Prepare\n");
});

it("shows only the selected timed format and keeps bullets stateless", async () => {
  const { plugin, notes } = fixture();
  plugin.data.timedTaskFormat = "bullet";
  expect(await plugin.addActivity(sunday, { name: "Read", start: 600, duration: 30 }, "- [ ] Chapter")).toBe(true);
  expect(notes.get(sunday)).toContain("- 10:00 - 10:30 Read\n    - [ ] Chapter");
  expect(plugin.getPlan(sunday)).toHaveLength(1);
  const read = () => plugin.getPlan(sunday).find(task => task.name === "Read")!;
  expect(read().plainBullet).toBe(true);
  expect(read().done).toBeUndefined();
  expect(await plugin.markBlockDone(sunday, read().id, true)).toBe(false);
  expect(await plugin.markChildDone(sunday, read().id, 1, true)).toBe(true);
  expect(notes.get(sunday)).toContain("- 10:00 - 10:30 Read\n    - [x] Chapter");
  const bullet = read();
  const before = notes.get(sunday);
  plugin.data.timedTaskFormat = "checkbox";
  await plugin.syncAll();
  expect(plugin.getPlan(sunday)).toHaveLength(1);
  expect(plugin.getPlan(sunday)[0].name).toContain("Work");
  expect(await plugin.saveActivityEdit(sunday, sunday, bullet)).toBe(false);
  expect(notes.get(sunday)).toBe(before);
  plugin.data.timedTaskFormat = "bullet";
  await plugin.syncAll();
  expect(await plugin.saveActivityEdit(sunday, sunday, { ...read(), name: "Study" })).toBe(true);
  expect(notes.get(sunday)).toContain("- 10:00 - 10:30 Study\n    - [x] Chapter");
});

it("schedules all-day tasks as bullets and restores their checkbox when unscheduled", async () => {
  const { plugin, notes } = fixture();
  plugin.data.timedTaskFormat = "bullet";
  notes.set(sunday, "- [ ] Errand #home\n  - Details\n");
  await plugin.syncDay(sunday);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, sunday, 600, 30)).toBe(true);
  expect(notes.get(sunday)).toContain("- 10:00 - 10:30 Errand #home\n  - Details");
  expect(await plugin.moveActivity(sunday, plugin.getPlan(sunday)[0].id, 630, 45)).toBe(true);
  expect(notes.get(sunday)).toContain("- 10:30 - 11:15 Errand #home");
  expect(await plugin.moveTimedToAllDay(sunday, plugin.getPlan(sunday)[0].id, sunday)).toBe(true);
  expect(notes.get(sunday)).toContain("- [ ] Errand #home\n  - Details");
});

it("uses the timed format when scheduling a weekly checkbox", async () => {
  const { plugin, notes } = await weeklyFixture();
  plugin.data.timedTaskFormat = "bullet";
  const task = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.moveAllDay(`weekly:${weeklyStart}`, task.id, "2026-12-09", 600, 45)).toBe(true);
  expect(notes.get("2026-12-09")).toContain("- 10:00 - 10:45 Plan launch 📅 2026-12-09 #priority/high\n  - [ ] Brief team");
});

it("protects hidden time ranges and completed checkboxes in bullet mode", async () => {
  const { plugin, notes, process } = fixture();
  plugin.data.timedTaskFormat = "bullet";
  notes.set(sunday, original + "- [x] Finished\n");
  await plugin.syncDay(sunday);
  expect(plugin.getPlan(sunday)).toEqual([]);
  expect(await plugin.addActivity(sunday, { name: "Overlap", start: 540, duration: 30 })).toBe(false);
  expect(await plugin.moveAllDay(sunday, plugin.getAllDay(sunday)[0].id, sunday, 600, 30)).toBe(false);
  expect(process).not.toHaveBeenCalled();
});

it("plans tasks and events together in mixed mode without changing their markers", async () => {
  const { plugin, notes } = fixture();
  expect(plugin.data.timedTaskFormat).toBe("mixed");
  expect(await plugin.addActivity(sunday, { name: "Call", start: 600, duration: 30, plainBullet: true }, "- [ ] Agenda")).toBe(true);
  expect(await plugin.addActivity(sunday, { name: "Write", start: 630, duration: 30 })).toBe(true);
  await plugin.syncDay(sunday);
  expect(plugin.getPlan(sunday)).toMatchObject([{ done: false }, { name: "Call", plainBullet: true }, { name: "Write", done: false }]);
  expect(notes.get(sunday)).toContain("- 10:00 - 10:30 Call\n    - [ ] Agenda");
  expect(notes.get(sunday)).toContain("- [ ] 10:30 - 11:00 Write");
  const event = plugin.getPlan(sunday)[1];
  expect(await plugin.markBlockDone(sunday, event.id)).toBe(false);
  expect(await plugin.addActivity(sunday, { name: "Conflict", start: 610, duration: 15 })).toBe(false);
  expect(await plugin.saveActivityEdit(sunday, saturday, { ...event, name: "Meeting", start: 660 })).toBe(true);
  expect(notes.get(saturday)).toContain("- 11:00 - 11:30 Meeting\n    - [ ] Agenda");
  expect(await plugin.markBlockDone(sunday, plugin.getPlan(sunday)[1].id)).toBe(true);
  expect(notes.get(sunday)).toContain("- [x] 10:30 - 11:00 Write");
});

it("retains all-day and weekly checkboxes when scheduling in mixed mode", async () => {
  const { plugin, notes } = await weeklyFixture();
  plugin.data.timedTaskFormat = "mixed";
  const day = "2026-12-09";
  expect(await plugin.addActivity(day, { name: "Errand", allDay: true, start: 0, duration: 0 })).toBe(true);
  expect(await plugin.moveAllDay(day, plugin.getAllDay(day)[0].id, day, 600, 30)).toBe(true);
  const task = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.moveAllDay(`weekly:${weeklyStart}`, task.id, day, 660, 30)).toBe(true);
  expect(notes.get(day)).toContain("- [ ] 10:00 - 10:30 Errand");
  expect(notes.get(day)).toContain("- [ ] 11:00 - 11:30 Plan launch");
});

it("round-trips a timed task and event by changing only the parent checkbox", async () => {
  const { plugin, notes } = fixture();
  const text = "## TaskTime\r\n* [ ] #team 9:05 AM – 10:20 AM [[Roadmap|Planning]] #priority/high 📅 2026-12-06 ^plan\r\n  - [x] [[Brief]]\r\n    - Nested detail\r\n  - [ ] Follow up\r\n## Notes\r\nLeave this alone.\r\n";
  notes.set(sunday, text);
  await plugin.syncDay(sunday);
  const task = plugin.getPlan(sunday)[0];
  expect(await plugin.saveActivityEdit(sunday, sunday, { ...task, plainBullet: true })).toBe(true);
  expect(notes.get(sunday)).toBe(text.replace("* [ ] ", "* "));
  const event = plugin.getPlan(sunday)[0];
  expect(event).toMatchObject({ plainBullet: true, start: 545, duration: 75, children: task.children });
  expect(event.done).toBeUndefined();
  expect(await plugin.saveActivityEdit(sunday, sunday, { ...event, plainBullet: false })).toBe(true);
  expect(notes.get(sunday)).toBe(text);
  expect(plugin.getPlan(sunday)[0].done).toBe(false);
});

it("applies a type change alongside a reschedule, title and subtask edit", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  const task = plugin.getPlan(sunday)[0];
  expect(await plugin.saveActivityEdit(sunday, saturday, { ...task, plainBullet: true,
    start: 600, name: "Review [[Plan]] #team" }, "- [x] Read")).toBe(true);
  expect(notes.get(saturday)).toContain("- 10:00 - 11:00 Review [[Plan]] #team\n  - [x] Read");
  expect(plugin.getPlan(sunday)).toHaveLength(0);
});

it("converts a timed weekly event to a checkbox without editing its children", async () => {
  const { plugin, notes } = await weeklyFixture();
  const key = `week:${weeklyStart}`;
  const text = "## Tasks\n- 15:00 - 16:00 [[Planning]] #work\n  - [ ] Child\n";
  notes.set(key, text);
  await plugin.syncDays([weeklyStart]);
  const event = plugin.getWeeklyTasks(weeklyStart)[0];
  expect(await plugin.saveWeeklyTask(weeklyStart, { ...event, plainBullet: false })).toBe(true);
  expect(notes.get(key)).toBe(text.replace("- 15:", "- [ ] 15:"));
});

it("rejects a conversion if someone changed a nested item while the dialog was open", async () => {
  const { plugin, notes, process } = fixture();
  await plugin.syncDay(sunday);
  const task = plugin.getPlan(sunday)[0];
  notes.set(sunday, original.replace("Child", "Changed"));
  expect(await plugin.saveActivityEdit(sunday, sunday, { ...task, plainBullet: true })).toBe(false);
  expect(process).not.toHaveBeenCalled();
});

it("converts both ways directly from a daily menu and preserves the original Markdown", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  menuState.actions.clear();
  plugin.showTaskMenu({ x: 0, y: 0 }, sunday, plugin.getPlan(sunday)[0]);
  expect(menuState.actions.has("Convert to task")).toBe(false);
  menuState.actions.get("Convert to event")!();
  await plugin.syncDay(sunday);
  expect(notes.get(sunday)).toBe(original.replace("- [ ] 09:", "- 09:"));
  expect(confirmAction).not.toHaveBeenCalled();
  menuState.actions.clear();
  plugin.showTaskMenu({ x: 0, y: 0 }, sunday, plugin.getPlan(sunday)[0]);
  expect(menuState.actions.has("Convert to event")).toBe(false);
  menuState.actions.get("Convert to task")!();
  await plugin.syncDay(sunday);
  expect(notes.get(sunday)).toBe(original);
});

it("asks before clearing a completed task and honors cancel", async () => {
  const { plugin, notes, process } = fixture();
  notes.set(sunday, original.replace("[ ]", "[x]"));
  await plugin.syncDay(sunday);
  menuState.actions.clear();
  plugin.showTaskMenu({ x: 0, y: 0 }, sunday, plugin.getPlan(sunday)[0]);
  vi.mocked(confirmAction).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  const convert = menuState.actions.get("Convert to event")!;
  convert();
  await Promise.resolve();
  expect(confirmAction).toHaveBeenCalledOnce();
  expect(process).not.toHaveBeenCalled();
  convert();
  await Promise.resolve();
  await plugin.syncDay(sunday);
  expect(notes.get(sunday)).toBe(original.replace("- [ ] 09:", "- 09:"));
});

it("omits conversions for all-day entries and single-format modes", () => {
  const { plugin } = fixture();
  for (const format of ["checkbox", "bullet", "mixed"] as const) {
    plugin.data.timedTaskFormat = format;
    menuState.actions.clear();
    plugin.showTaskMenu({ x: 0, y: 0 }, sunday, { id: "1", name: "Test", start: 540, duration: 30,
      plainBullet: format === "bullet", allDay: format === "mixed" });
    expect([...menuState.actions.keys()].some(label => label.startsWith("Convert to"))).toBe(false);
  }
});

it("routes a weekly event conversion to its weekly note only", async () => {
  const { plugin, notes } = await weeklyFixture();
  const key = `week:${weeklyStart}`;
  const text = "## Tasks\n- 15:00 - 16:00 [[Meeting]] #work\n  - [x] Prepare\n";
  notes.set(key, text);
  await plugin.syncDays([weeklyStart]);
  menuState.actions.clear();
  plugin.showWeeklyTaskMenu({ x: 0, y: 0 }, weeklyStart, plugin.getWeeklyTasks(weeklyStart)[0], [weeklyStart]);
  menuState.actions.get("Convert to task")!();
  await plugin.syncDays([weeklyStart]);
  expect(notes.get(key)).toBe(text.replace("- 15:", "- [ ] 15:"));
  expect(notes.get(weeklyStart)).toBe(original);
});

it("follows rules-note and folder renames without creating any notes", async () => {
  const { plugin } = upgradeFixture();
  const listeners = new Map<string, (file: { path: string }, oldPath: string) => void>();
  Object.assign(plugin.app.vault, { on: (event: string, callback: (file: { path: string }, oldPath: string) => void) => {
    listeners.set(event, callback);
  } });
  vi.stubGlobal("window", { setTimeout: vi.fn(), clearTimeout: vi.fn() });
  try {
    await plugin.onload();
    plugin.data.repeatNotePath = "Plan/TaskTime Repeats.md";
    const rename = listeners.get("rename")!;
    rename({ path: "New" }, "Plan");
    expect(plugin.data.repeatNotePath).toBe("New/TaskTime Repeats.md");
    rename({ path: "New/My rules.md" }, "New/TaskTime Repeats.md");
    expect(plugin.saveData).toHaveBeenLastCalledWith(expect.objectContaining({ repeatNotePath: "New/My rules.md" }));
    expect(createNoteFor).not.toHaveBeenCalled();
  } finally { vi.unstubAllGlobals(); }
});
it("reviews today's repeats, excludes conflicts, and saves each selected entry once", async () => {
  const { plugin, notes, process } = fixture();
  Object.assign(plugin.data, { repeatsEnabled: true, repeatNotePath: "Plan.md" });
  Object.assign(plugin.app.vault, { getFileByPath: (path: string) => ({ path }) });
  const rule = (id: string, body: string) => ["```tasktime-repeat", "id: " + id, "frequency: daily", "start: 2020-01-01", "", body, "```"].join("\n");
  notes.set("Plan.md", [rule("check", "- [ ] Exercise"), rule("event", "- 12:00 - 13:00 Lunch"),
    rule("busy", "- [ ] 12:30 - 13:00 Call")].join("\n"));
  vi.mocked(confirmAction).mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  await plugin.addTodaysRepeats();
  expect(process).not.toHaveBeenCalled();
  expect(confirmDailyNoteCreation).not.toHaveBeenCalled();
  await plugin.addTodaysRepeats();
  expect(confirmDailyNoteCreation).toHaveBeenCalledOnce();
  expect(notes.get("Plan.md")?.match(/generated:/g)).toHaveLength(1);
  expect([...notes.values()].join("\n")).not.toContain("tasktime:repeat=");
  expect(notes.get("Plan.md")).toContain("generated: ");
  expect([...notes.entries()].filter(([key]) => key !== "Plan.md").map(([, text]) => text).join("\n")).not.toMatch(/Lunch|Call/);
  await plugin.addTodaysRepeats();
  expect(confirmAction).toHaveBeenCalledTimes(2);
});

it("generates today's copies once, honors missing-note settings and limits optional catch-up", async () => {
  const { dateKey, addDays } = await import("../src/domain/plan");
  const today = dateKey(new Date()), yesterday = addDays(today, -1), old = addDays(today, -8);
  const { plugin, notes, process } = fixture();
  notes.clear();
  Object.assign(plugin.data, { repeatsEnabled: true, repeatNotePath: "Plan.md", askForRepeatNote: false });
  Object.assign(plugin.app.vault, { getFileByPath: (path: string) => ({ path }) });
  notes.set("Plan.md", ["```tasktime-repeat","id: work","frequency: daily","start: " + old,"","- [ ] Work","```"].join("\n"));
  notes.set(yesterday, "");
  notes.set(old, "");
  await plugin.generateRepeats();
  expect(process).not.toHaveBeenCalled();
  expect(confirmDailyNoteCreation).not.toHaveBeenCalled();
  notes.set(today, "");
  plugin.data.autoGenerateRepeats = false;
  await plugin.generateRepeats();
  expect(process).not.toHaveBeenCalled();
  plugin.data.autoGenerateRepeats = true;
  await Promise.all([plugin.generateRepeats(), plugin.generateRepeats()]);
  expect(notes.get(today)).toContain("- [ ] Work");
  expect(notes.get(yesterday)).toBe("");
  plugin.data.generateMissedRepeats = true;
  await plugin.generateRepeats();
  expect(notes.get(today)?.match(/Work/g)).toHaveLength(1);
  expect(notes.get(yesterday)).toContain("- [ ] Work");
  expect(notes.get(old)).toBe("");
  expect(confirmDailyNoteCreation).not.toHaveBeenCalled();
});

it("checks at local day rollover and when today's Daily Note appears", async () => {
  const { plugin } = upgradeFixture();
  const generate = vi.spyOn(plugin, "generateRepeats").mockResolvedValue(undefined);
  const creates: ((file: { path: string }) => void)[] = [];
  Object.assign(plugin.app.vault, { on: (name: string, callback: typeof creates[number]) => {
    if (name === "create") creates.push(callback);
  } });
  Object.assign(plugin.app.workspace, { detachLeavesOfType: vi.fn() });
  Object.assign(plugin, { registerInterval: vi.fn() });
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2030, 3, 5, 23, 59, 30));
  vi.stubGlobal("window", { setTimeout, clearTimeout, setInterval });
  try {
    await plugin.onload();
    vi.mocked(plugin.app.workspace.onLayoutReady).mock.calls[0][0]();
    Object.assign(plugin.data, { repeatsEnabled: true, repeatNotePath: "Rules.md" });
    await vi.advanceTimersByTimeAsync(120000);
    expect(generate).toHaveBeenCalledTimes(2);
    vi.mocked(findDailyNote).mockResolvedValue({ path: "Today.md" } as never);
    creates.forEach(callback => callback({ path: "Unrelated.md" }));
    await vi.advanceTimersByTimeAsync(1200);
    expect(generate).toHaveBeenCalledTimes(2);
    creates.forEach(callback => callback({ path: "Today.md" }));
    await vi.advanceTimersByTimeAsync(1200);
    expect(generate).toHaveBeenLastCalledWith(true);
    expect(generate).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});

it("asks once for a missing note and leaves all due copies planned on cancellation", async () => {
  const { plugin, notes, process } = fixture();
  Object.assign(plugin.data, { repeatsEnabled: true, repeatNotePath: "Plan.md" });
  Object.assign(plugin.app.vault, { getFileByPath: (path: string) => ({ path }) });
  const rule = (id: string) => ["```tasktime-repeat", "id: " + id, "frequency: daily", "start: 2020-01-01", "", "- [ ] " + id, "```"].join("\n");
  notes.clear();
  notes.set("Plan.md", rule("one") + "\n" + rule("two"));
  vi.mocked(confirmDailyNoteCreation).mockResolvedValue(false);
  await plugin.generateRepeats();
  expect(confirmDailyNoteCreation).toHaveBeenCalledOnce();
  expect(process).not.toHaveBeenCalled();
  expect(createNoteFor).not.toHaveBeenCalled();
});

it("undoes the latest resize once and never saves undo data in configuration", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  expect(plugin.canUndoSchedule).toBe(false);
  expect(await plugin.moveActivity(sunday, plugin.getPlan(sunday)[0].id, 540, 90)).toBe(true);
  const resized = notes.get(sunday);
  expect(await plugin.moveActivity(sunday, plugin.getPlan(sunday)[0].id, 610, 90)).toBe(true);
  expect(plugin.canUndoSchedule).toBe(true);
  expect(await Promise.all([plugin.undoSchedule(), plugin.undoSchedule()])).toEqual([true, false]);
  expect(notes.get(sunday)).toBe(resized);
  expect(plugin.canUndoSchedule).toBe(false);
  await plugin.persist();
  expect(JSON.stringify(vi.mocked(plugin.saveData).mock.calls)).not.toContain("Afterword");
});

it("restores both sides of a move, keeping the new note and its template", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60);
  expect(await plugin.undoSchedule()).toBe(true);
  expect(notes.get(sunday)).toBe(original);
  expect(notes.get(saturday)).toBe("# Created by Journals\n");
  expect(plugin.getPlan(saturday)).toEqual([]);
});

it.each([saturday, sunday])("rejects undo without writing if %s changed after a move", async date => {
  const { plugin, notes, process } = fixture();
  await plugin.syncDay(sunday);
  await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60);
  notes.set(date, notes.get(date) + "Edit\n");
  const edited = new Map(notes);
  process.mockClear();
  expect(await plugin.undoSchedule()).toBe(false);
  expect(notes).toEqual(edited);
  expect(process).not.toHaveBeenCalled();
});

it("copies without overwriting the source or duplicating block IDs and resets checkboxes", async () => {
  const { plugin, notes } = fixture();
  const source = "## TaskTime\n- [x] 09:00 - 10:00 Work [[A]] #work ^one\n  - [x] Read ^two\n    - Detail\n";
  notes.set(sunday, source);
  await plugin.syncDay(sunday);
  const id = plugin.getPlan(sunday)[0].id;
  expect(await plugin.copyActivity(sunday, id, sunday, 550)).toBe(false);
  expect(await plugin.copyActivity(sunday, id, saturday, 600)).toBe(true);
  expect(notes.get(sunday)).toBe(source);
  expect(notes.get(saturday)).toContain("- [ ] 10:00 - 11:00 Work [[A]] #work\n    - [ ] Read\n      - Detail");
  expect(await plugin.undoSchedule()).toBe(true);
  expect(notes.get(saturday)).toBe("# Created by Journals\n");
});

it("opens an independent event draft from the menu without writing", async () => {
  const { plugin, notes, process } = fixture();
  notes.set(sunday, "## TaskTime\n- 09:00 - 10:00 Review [[A]] #meeting\n  - Notes\n");
  await plugin.syncDay(sunday);
  const open = vi.spyOn(plugin, "openActivityModal").mockImplementation(() => {});
  plugin.showTaskMenu({ x: 0, y: 0 }, sunday, plugin.getPlan(sunday)[0]);
  menuState.actions.get("Duplicate event…")!();
  expect(open).toHaveBeenCalledWith(sunday, undefined, expect.objectContaining({
    start: 600, duration: 60, name: "Review [[A]] #meeting", plainBullet: true, nested: "- Notes",
  }));
  expect(process).not.toHaveBeenCalled();
});

it("rolls back a partial undo if the destination cannot be written", async () => {
  const { plugin, notes, process } = fixture();
  await plugin.syncDay(sunday);
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(true);
  const moved = new Map(notes);
  const write = process.getMockImplementation()!;
  process.mockImplementationOnce(write).mockRejectedValueOnce(new Error("Write failed"));
  expect(await plugin.undoSchedule()).toBe(false);
  expect(notes).toEqual(moved);
});

it("refuses undo when note settings change and keeps a failed copy from modifying the source", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  vi.mocked(confirmDailyNoteCreation).mockResolvedValueOnce(false);
  expect(await plugin.copyActivity(sunday, plugin.getPlan(sunday)[0].id, saturday, 615)).toBe(false);
  expect(notes.has(saturday)).toBe(false);
  expect(notes.get(sunday)).toBe(original);
  expect(await plugin.moveActivity(sunday, plugin.getPlan(sunday)[0].id, 600, 60)).toBe(true);
  const edited = notes.get(sunday);
  plugin.data.noteHeading = "Changed";
  expect(plugin.canUndoSchedule).toBe(false);
  expect(await plugin.undoSchedule()).toBe(false);
  expect(notes.get(sunday)).toBe(edited);
});

it("expires old Undo notifications and reports only committed task completion", async () => {
  const { plugin } = fixture();
  const feedback = vi.spyOn(plugin as unknown as { scheduleFeedback(message: string, current?: () => boolean): void }, "scheduleFeedback");
  await plugin.syncDay(sunday);
  await plugin.moveActivity(sunday, plugin.getPlan(sunday)[0].id, 540, 90);
  const first = feedback.mock.lastCall![1]!;
  expect(first()).toBe(true);
  await plugin.moveActivity(sunday, plugin.getPlan(sunday)[0].id, 540, 30);
  expect(first()).toBe(false);
  const second = feedback.mock.lastCall![1]!;
  expect(second()).toBe(true);
  await plugin.markBlockDone(sunday, plugin.getPlan(sunday)[0].id, true);
  expect(second()).toBe(false);
  expect(feedback).toHaveBeenLastCalledWith("Task completed", undefined, true);
  await plugin.markBlockDone(sunday, "missing", false);
  expect(feedback).toHaveBeenCalledTimes(3);
});

it("skips startup configuration rewrites and avoids note reads for presentation changes", async () => {
  const { plugin } = upgradeFixture();
  Object.assign(plugin, { loadData: async () => configuration(null) });
  await plugin.onload();
  expect(plugin.saveData).not.toHaveBeenCalled();
  await plugin.syncDay(sunday);
  vi.mocked(findDailyNote).mockClear();
  plugin.data.showPlannerTooltips = false;
  await plugin.persist();
  expect(findDailyNote).not.toHaveBeenCalled();
  plugin.data.noteHeading = "Plan";
  await plugin.persist();
  expect(findDailyNote).toHaveBeenCalledOnce();
  expect(plugin.getPlan(sunday)).toHaveLength(0);
});

it("keeps one timer, releases its screen request at the cap and retains the review without writing", async () => {
  const { plugin, process } = fixture();
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  try {
    vi.setSystemTime(new Date(2026, 11, 6, 8));
    const release = vi.fn(async () => {});
    const request = vi.fn(async () => Object.assign(new EventTarget(), { released: false, release }));
    const ownerDocument = Object.assign(new EventTarget(), { hidden: false, defaultView: { navigator: { wakeLock: { request } } } });
    Object.assign(plugin.app.workspace, { containerEl: { ownerDocument } });
    const save = vi.fn();
    Object.assign(plugin.app, { saveLocalStorage: save });
    Object.assign(plugin.data, { activityTimerEnabled: true, activityTimerAwake: true });
    plugin.activityTimer.start("Walk", true, 10);
    plugin.activityTimer.start("Second", true, 60);
    await Promise.resolve();
    expect(request).toHaveBeenCalledExactlyOnceWith("screen");
    expect(save).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(600000);
    expect(release).toHaveBeenCalledOnce();
    expect(save.mock.calls.at(-1)![1]).toMatchObject({ name: "Walk", stopped: Date.now() });
    expect(plugin.activityTimer.active).toBe(true);
    expect(process).not.toHaveBeenCalled();
  } finally {
    plugin.activityTimer.dispose();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it.each(["scheduled", "new", "disabled", "short", "rescheduled"] as const)(
  "handles the next timed entry for a %s timer", async scenario => {
    const { plugin, notes, process } = fixture();
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      vi.setSystemTime(new Date(2026, 11, 6, 8, scenario === "short" ? 55 : 40, 37));
      const storage = vi.fn();
      Object.assign(plugin.app, { saveLocalStorage: storage });
      Object.assign(plugin.data, { activityTimerEnabled: true, timedTaskFormat: "mixed", activityTimerStopNext: scenario !== "disabled" });
      if (scenario === "scheduled") notes.set(sunday, original + "- 08:40 - 08:50 Shower\n    - [ ] Child\n");
      await plugin.syncDay(sunday);
      const estimate = plugin.getPlan(sunday).find(a => a.name === "Shower");
      plugin.activityTimer.start("Shower", true, 180, estimate);
      if (scenario === "rescheduled") {
        notes.set(sunday, original.replace("09:00", "08:55"));
        await plugin.syncDay(sunday);
      }
      await vi.advanceTimersByTimeAsync(21 * 60000);
      if (scenario === "disabled" || scenario === "short") {
        expect(process).not.toHaveBeenCalled();
        const last = storage.mock.calls.at(-1)![1];
        expect(!!last.stopped).toBe(scenario === "short");
        return;
      }
      expect(plugin.activityTimer.active).toBe(false);
      const text = notes.get(sunday)!;
      expect(text).toContain(scenario === "rescheduled" ? "08:40 - 08:55 Shower" : "08:40 - 09:00 Shower");
      expect(text.match(/Shower/g)).toHaveLength(1);
      expect(text).toContain("Work #priority/high");
      if (estimate) expect(text).toContain("Shower\n    - [ ] Child");
      expect(process).toHaveBeenCalledOnce();
    } finally {
      plugin.activityTimer.dispose();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

it("reloads the schedule before resolving a timer that passed both cutoffs while closed", async () => {
  const { plugin, notes } = fixture();
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  try {
    vi.setSystemTime(new Date(2026, 11, 6, 8, 30));
    const storage = vi.fn();
    Object.assign(plugin.app, { saveLocalStorage: storage });
    Object.assign(plugin.data, { activityTimerEnabled: true, timedTaskFormat: "mixed" });
    plugin.activityTimer.start("Walk", true, 180);
    const pending = storage.mock.calls[0][1];
    plugin.activityTimer.dispose();
    const { plugin: restarted, notes: recovered } = fixture();
    restarted.data = plugin.data;
    Object.assign(restarted.app, { saveLocalStorage: storage, loadLocalStorage: () => pending });
    Object.assign(restarted.app.workspace, { onLayoutReady: (run: () => void) => run() });
    recovered.set(sunday, notes.get(sunday)!);
    vi.setSystemTime(new Date(2026, 11, 6, 12));
    restarted.activityTimer.restore();
    await vi.advanceTimersByTimeAsync(1);
    expect(recovered.get(sunday)).toContain("08:30 - 09:00 Walk");
    expect(restarted.activityTimer.active).toBe(false);
    restarted.activityTimer.dispose();
  } finally {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("only offers the timer for active saved tasks and events and rejects an expired menu", () => {
  const { plugin } = fixture();
  plugin.data.activityTimerEnabled = true;
  const open = vi.spyOn(plugin.activityTimer, "open").mockImplementation(() => {});
  const task = { id: "task", name: "Breakfast", start: 540, duration: 30 };
  const action = (date = sunday, fields = {}) => {
    menuState.actions.clear();
    plugin.showTaskMenu({ x: 1, y: 2 }, date, { ...task, ...fields });
    expect(menuState.actions.has("Start activity timer")).toBe(false);
    return menuState.actions.get("Timer setup");
  };
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 6, 8, 59));
    expect(action()).toBeUndefined();
    vi.setSystemTime(new Date(2026, 11, 6, 9));
    expect(action(saturday)).toBeUndefined();
    expect(action("2026-12-07")).toBeUndefined();
    expect(action(sunday, { done: true })).toBeUndefined();
    expect(action(sunday, { allDay: true })).toBeUndefined();
    expect(action(sunday, { plainBullet: true })).toBeDefined();
    const start = action()!;
    start();
    expect(open).toHaveBeenCalledWith(task);
    vi.setSystemTime(new Date(2026, 11, 6, 9, 30));
    start();
    expect(open).toHaveBeenCalledOnce();
    expect(action()).toBeUndefined();
  } finally { vi.useRealTimers(); }
});

async function sharedTimerFixture() {
  const path = ".custom/plugins/tasktime/ActivityTimer.json";
  const local = new Map<string, unknown>();
  const { plugin, notes, process } = fixture();
  const { TimerSync } = await import("../src/application/timer-sync");
  Object.assign(plugin.data, { activityTimerEnabled: true, activityTimerSync: true, timedTaskFormat: "mixed" });
  Object.assign(plugin.app.workspace, { onLayoutReady: (run: () => void) => run() });
  Object.assign(plugin.app, {
    loadLocalStorage: (key: string) => local.get(key),
    saveLocalStorage: (key: string, value: unknown) => local.set(key, value),
  });
  Object.assign(plugin.app.vault, {
    configDir: ".custom",
    adapter: {
      exists: async (key: string) => notes.has(key),
      read: async (key: string) => notes.get(key),
      write: async (key: string, text: string) => { notes.set(key, text); },
      rename: async (from: string, to: string) => { notes.set(to, notes.get(from)!); notes.delete(from); },
      process: async (key: string, fn: (text: string) => string) => { notes.set(key, fn(notes.get(key)!)); },
    },
  });
  const peer = () => {
    const storage = new Map<string, unknown>();
    return new TimerSync({
      vault: plugin.app.vault,
      loadLocalStorage: (key: string) => storage.get(key),
      saveLocalStorage: (key: string, value: unknown) => storage.set(key, value),
    } as never);
  };
  return { path, local, plugin, notes, process, TimerSync, peer };
}

it.each([".custom/plugins/tasktime/TaskTime Timer.json", "TaskTime Timer.json"])(
  "migrates %s and saves a remote stop once despite stale actions and replay", async legacy => {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.setSystemTime(new Date(2026, 11, 6, 8));
  const { path, local, plugin, notes, process, TimerSync, peer } = await sharedTimerFixture();
  try {
    const remoteDone = legacy.startsWith(".");
    const laptop = remoteDone ? peer() : new TimerSync(plugin.app);
    const { startRecording } = await import("../src/domain/activity-timer");
    const r = startRecording(plugin.data, new Date(), "Walk", true, 180);
    notes.set("TaskTime Timer.json", "personal file");
    await laptop.write(r);
    expect(notes.get("TaskTime Timer.json")).toBe("personal file");
    // Simulate upgrading a vault containing an active legacy timer.
    notes.set(legacy, notes.get(path)!);
    notes.delete(path);
    expect(laptop.owner).toBe(true);
    const phone = peer();
    await phone.pull();
    expect(notes.has(legacy)).toBe(false);
    expect(notes.has(path)).toBe(true);
    expect(phone.recording?.started).toBe(r.started);
    expect(phone.owner).toBe(false);
    vi.setSystemTime(remoteDone ? new Date(2026, 11, 6, 8, 23) : new Date(2026, 11, 6, 9));
    if (!remoteDone) await phone.write({ ...r, stopped: Date.now() }, true);
    const pending = notes.get(path)!;
    expect(notes.get(sunday)).toBe(original);
    plugin.activityTimer.restore();
    await vi.advanceTimersByTimeAsync(1);
    if (remoteDone) {
      expect(local.has("tasktime:timer-owner:v1")).toBe(false);
      expect(notes.get(sunday)).toBe(original);
      const timer = plugin.activityTimer;
      const active = timer["current"]!;
      await Promise.all([timer["finish"](active), timer["finish"](active)]);
    }
    await expect(laptop.write({ ...r, stopped: Date.now() })).rejects.toThrow("another device");
    await laptop.pull();
    expect(laptop.recording).toBeUndefined();
    expect(notes.get(sunday)).toContain(remoteDone ? "08:00 - 08:23 Walk" : "08:00 - 09:00 Walk");
    expect(notes.get(path)).not.toContain("Walk");
    await phone.pull();
    expect(phone.recording).toBeUndefined();
    notes.set(path, pending);
    await plugin.activityTimer.receive();
    expect(plugin.activityTimer.active).toBe(false);
    expect(process.mock.calls.filter(([file]) => file.path === sunday)).toHaveLength(1);
    if (remoteDone) {
      // A short recording needs review, but no peer should ever see that draft.
      await laptop.pull();
      const short = startRecording(plugin.data, new Date(), "Groceries", true, 180);
      await laptop.write(short);
      const timer = plugin.activityTimer;
      await timer.receive();
      const review = vi.spyOn(timer, "open").mockImplementation(() => {});
      vi.setSystemTime(Date.now() + 120000);
      await timer["finish"](timer["current"]!);
      expect(review).toHaveBeenCalledOnce();
      expect(local.get("tasktime:activity-timer:v1")).toMatchObject({ name: "Groceries", stopped: Date.now() });
      await laptop.pull();
      expect(laptop.recording).toBeUndefined();
      expect(notes.get(path)).not.toContain("Groceries");
      expect(notes.get(sunday)).not.toContain("Groceries");
      await timer["save"](timer["current"]!, short.start, 10);
      expect(notes.get(sunday)?.match(/Groceries/g)).toHaveLength(1);
      expect(local.get("tasktime:activity-timer:v1")).toBeNull();
    }
    const stopped = { ...r, stopped: Date.now() };
    await laptop.pull();
    await laptop.write(stopped);
    await phone.pull();
    await phone.claimSave();
    await expect(laptop.claimSave()).rejects.toThrow("another device");
    await laptop.pull();
    await expect(laptop.claimSave()).rejects.toThrow("Another device is saving");
    vi.setSystemTime(Date.now() + 61000);
    await laptop.claimSave();
    await expect(phone.check()).rejects.toThrow("another device");
    await laptop.releaseSave();
    await phone.pull();
    await phone.claimSave();
    notes.set(path, '{"unrelated":true}');
    await expect(phone.pull()).rejects.toThrow("Invalid shared timer");
    expect(notes.get(path)).toBe('{"unrelated":true}');
  } finally {
    plugin.activityTimer.dispose();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it.each(["source", "destination", "both"])("verifies lost move acknowledgements on %s and preserves undo", async fault => {
  const { plugin, notes, process } = fixture();
  notes.set(saturday, "# Existing\n");
  await plugin.syncDay(sunday);
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, transform) => {
    const text = await normal(file, transform);
    if (fault === "both" || fault === (file.path === sunday ? "source" : "destination")) throw new Error("Lost response");
    return text;
  });
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(true);
  expect(notes.get(sunday)).not.toContain("Work");
  expect(notes.get(saturday)?.match(/Work/g)).toHaveLength(1);
  expect(notes.get(saturday)).toContain("  - [ ] Child");
  process.mockImplementation(normal);
  await plugin.undoSchedule();
  expect(notes.get(sunday)).toBe(original);
  expect(notes.get(saturday)).toBe("# Existing\n");
});

it.each(["edited source", "unreadable source", "edited destination"])("protects nested content after ambiguous move with %s", async fault => {
  const { plugin, notes, process } = fixture();
  notes.set(saturday, "# Existing\n");
  await plugin.syncDay(sunday);
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, transform) => {
    const text = await normal(file, transform);
    if (fault === "edited destination" ? file.path !== saturday : file.path !== sunday) return text;
    if (fault === "unreadable source") vi.spyOn(plugin.app.vault, "read").mockRejectedValueOnce(new Error("Offline"));
    else notes.set(file.path, text + "External\n");
    throw new Error("Write outcome unknown");
  });
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(false);
  expect(notes.get(saturday)).toContain("  - [ ] Child");
  if (fault === "edited destination") {
    expect(notes.get(sunday)).toBe(original);
    expect(notes.get(saturday)).toContain("External");
  } else if (fault === "edited source") expect(notes.get(sunday)).toContain("External");
});

it("keeps a weekly transfer after the source reports failure following removal", async () => {
  const { plugin, notes, process } = await weeklyFixture();
  const normal = process.getMockImplementation()!;
  process.mockImplementation(async (file, transform) => {
    const text = await normal(file, transform);
    if (file.path === "week:" + weeklyStart) throw new Error("Lost response");
    return text;
  });
  expect(await plugin.transferWeekly(weeklyStart, true, plugin.getWeeklyTasks(weeklyStart)[0].id, weeklyStart)).toBe(true);
  expect(notes.get("week:" + weeklyStart)).not.toContain("Plan launch");
  expect(notes.get(weeklyStart)).toContain("Brief team");
});

it.each(["failed read", "failed rules", "later", "removed", "earlier", "edit target"])(
  "keeps the recording for review on %s during an automatic save", async fault => {
    const { plugin, notes, process } = fixture();
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      vi.setSystemTime(new Date(2026, 11, 6, 8, 40));
      const storage = vi.fn();
      Object.assign(plugin.app, { saveLocalStorage: storage });
      plugin.data.activityTimerEnabled = true;
      if (fault === "edit target") notes.set(sunday, original + "- 08:40 - 09:00 Walk\n");
      await plugin.syncDay(sunday);
      const target = plugin.getPlan(sunday).find(a => a.name === "Walk");
      plugin.activityTimer.start("Walk", true, 180, target);
      if (fault === "failed read") {
        notes.set(sunday, original.replace("09:00", "09:30"));
        vi.spyOn(plugin.app.vault, "read").mockRejectedValueOnce(new Error("Temporary failure"));
      } else if (fault === "failed rules") {
        Object.assign(plugin.data, { repeatsEnabled: true, repeatNotePath: "Rules.md" });
        Object.assign(plugin.app.vault, { getFileByPath: () => null });
      } else {
        const save = plugin.saveRecording.bind(plugin);
        vi.spyOn(plugin, "saveRecording").mockImplementationOnce((...args) => {
          notes.set(sunday, fault === "removed" ? "## TaskTime\n" : notes.get(sunday)!.replace("09:00", fault === "earlier" ? "08:55" : "09:30"));
          return save(...args);
        });
      }
      await vi.advanceTimersByTimeAsync(20 * 60000 + 1);
      expect(process).not.toHaveBeenCalled();
      expect(plugin.activityTimer.active).toBe(true);
      expect(storage.mock.calls.at(-1)?.[1]).toMatchObject({ name: "Walk", stopped: new Date(2026, 11, 6, 9).getTime() });
      if (fault === "failed read") {
        const review = plugin.activityTimer["current"]!;
        await plugin.activityTimer["save"](review, review.start, 20);
        expect(notes.get(sunday)).toContain("08:40 - 09:00 Walk");
        expect(plugin.activityTimer.active).toBe(false);
      }
    } finally {
      plugin.activityTimer.dispose();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

it.each(["same", "earlier", "later", "removed", "read failure", "after claim"])(
  "validates a peer timer cutoff on the owner with %s", async scenario => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    vi.setSystemTime(new Date(2026, 11, 6, 8));
    const { plugin, notes, process, TimerSync, peer } = await sharedTimerFixture();
    try {
      const { startRecording } = await import("../src/domain/activity-timer");
      const owner = new TimerSync(plugin.app);
      const r = startRecording(plugin.data, new Date(), "Walk", true, 180);
      await owner.write(r);
      const phone = peer();
      await phone.pull();
      await plugin.syncDay(sunday);
      vi.setSystemTime(new Date(2026, 11, 6, 9));
      await phone.write({ ...r, stopped: Date.now() }, true);
      if (scenario === "later" || scenario === "earlier") notes.set(sunday, original.replace("09:00", scenario === "later" ? "09:30" : "08:50"));
      if (scenario === "removed") notes.set(sunday, "## TaskTime\n");
      if (scenario === "read failure") vi.spyOn(plugin.app.vault, "read").mockRejectedValueOnce(new Error("Offline"));
      if (scenario === "after claim") {
        const save = plugin.saveRecording.bind(plugin);
        vi.spyOn(plugin, "saveRecording").mockImplementationOnce((...args) => {
          notes.set(sunday, original.replace("09:00", "09:30"));
          return save(...args);
        });
      }
      plugin.activityTimer.restore();
      await vi.advanceTimersByTimeAsync(5001);
      await phone.pull();
      expect(phone.requested).toBeFalsy();
      if (scenario === "same" || scenario === "earlier") {
        expect(notes.get(sunday)).toContain(scenario === "same" ? "08:00 - 09:00 Walk" : "08:00 - 08:50 Walk");
        expect(process).toHaveBeenCalledOnce();
        expect(phone.recording).toBeUndefined();
      } else {
        expect(process).not.toHaveBeenCalled();
        expect(phone.recording?.stopped).toBeDefined();
        await phone.claimSave();
      }
    } finally {
      plugin.activityTimer.dispose();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

it("does not reverse a committed move when refreshing the source fails", async () => {
  const { plugin, notes, process } = fixture();
  notes.set(saturday, "# Existing\n");
  await plugin.syncDay(sunday);
  const normal = process.getMockImplementation()!;
  const read = plugin.app.vault.read;
  process.mockImplementation(async (file, transform) => {
    const text = await normal(file, transform);
    if (file.path === sunday) {
      vi.spyOn(plugin.app.vault, "read").mockImplementation(async f => {
        if (f.path === sunday) throw new Error("Refresh unavailable");
        return read(f);
      });
    }
    return text;
  });
  expect(await plugin.moveActivityToDay(sunday, plugin.getPlan(sunday)[0].id, saturday, 600, 60)).toBe(true);
  expect(notes.get(saturday)).toContain("  - [ ] Child");
  expect(notes.get(sunday)).not.toContain("Work");
  expect(process).toHaveBeenCalledTimes(2);
});

it.each(["desktop", "mobile"])("keeps a failed automatic cutoff reviewable and saves it once on %s", async device => {
  const { Platform } = await import("obsidian");
  const previous = Platform.isMobile;
  const { plugin, notes, process } = fixture();
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  try {
    Object.assign(Platform, { isMobile: device === "mobile" });
    const labels: string[] = [];
    const status = {
      show: vi.fn(), hide: vi.fn(), empty: vi.fn(), remove: vi.fn(),
      createEl: () => ({ createSpan: ({ text }: { text: string }) => { labels.push(text); return { isConnected: false }; } }),
    };
    Object.assign(plugin, { addStatusBarItem: () => status });
    Object.assign(plugin.app, { saveLocalStorage: vi.fn() });
    vi.setSystemTime(new Date(2026, 11, 6, 8, 40));
    plugin.data.activityTimerEnabled = true;
    await plugin.syncDay(sunday);
    const timer = plugin.activityTimer;
    timer.start("Walk", true, 180);
    notes.set(sunday, original.replace("09:00", "09:30"));
    await vi.advanceTimersByTimeAsync(20 * 60000 + 1);
    expect(process).not.toHaveBeenCalled();
    expect(labels.includes("Review recording")).toBe(device === "desktop");
    const stopped = timer["current"]!;
    expect(stopped.stopped).toBeDefined();
    const normal = process.getMockImplementation()!;
    process.mockImplementation(async (file, transform) => {
      const result = await normal(file, transform);
      vi.spyOn(plugin.app.vault, "read").mockRejectedValueOnce(new Error("Refresh failed"));
      return result;
    });
    await timer["save"](stopped, stopped.start, 20);
    expect(timer.active).toBe(false);
    expect(process).toHaveBeenCalledOnce();
    expect(notes.get(sunday)?.match(/Walk/g)).toHaveLength(1);
  } finally {
    plugin.activityTimer.dispose();
    Object.assign(Platform, { isMobile: previous });
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it("limits repeatable Blocks paste to the same day or configured week and uses guarded creation and undo", async () => {
  const { plugin, notes } = fixture();
  const source = "## TaskTime\n- [x] 09:00 - 10:00 Work [[A]] #work ^one\n  - [x] Read ^two\n";
  notes.set(sunday, source);
  await plugin.syncDay(sunday);
  const task = plugin.getPlan(sunday)[0], clipboard = plugin.blockClipboard;
  clipboard.copy(true, sunday, task);
  expect(await clipboard.paste(true, saturday, 600)).toBe(false);
  expect(await clipboard.paste(false, sunday, 600)).toBe(false);
  expect(await clipboard.paste(true, sunday, 550)).toBe(false);
  expect(await clipboard.paste(true, sunday, 600)).toBe(true);
  expect(await clipboard.paste(true, sunday, 660)).toBe(true);
  expect(notes.get(sunday)).toContain("- [ ] 11:00 - 12:00 Work [[A]] #work\n    - [ ] Read");
  expect(await plugin.undoSchedule()).toBe(true);
  expect(notes.get(sunday)).not.toContain("12:00");
  plugin.data.weekStartsOn = 1;
  clipboard.copy(false, sunday, task);
  expect(await clipboard.paste(false, "2026-12-07", 600)).toBe(false);
  vi.mocked(confirmDailyNoteCreation).mockResolvedValueOnce(false);
  expect(await clipboard.paste(false, saturday, 600)).toBe(false);
  expect(notes.has(saturday)).toBe(false);
  expect(await clipboard.paste(false, saturday, 600)).toBe(true);
  expect(notes.get(saturday)).toContain("- [ ] 10:00 - 11:00 Work [[A]] #work\n    - [ ] Read");
  plugin.data.weekStartsOn = 0;
  expect(clipboard.available(false, saturday)).toBe(false);
});

it("reads the latest notification sources across edits, moves and deletion without writing or changing planner entries", async () => {
  const { plugin, notes, process } = fixture();
  plugin.app.vault.cachedRead = plugin.app.vault.read;
  const service = new TaskService({ getApp: () => plugin.app, getData: () => plugin.data, onChange: vi.fn() });
  const read = () => service.notificationEntries([sunday, saturday]);
  expect(await read()).toMatchObject([{ day: sunday, task: { start: 540 } }]);
  const updated = "## TaskTime\n- 23:15 - 00:15 Late\n- [ ] Inbox\n";
  notes.set(sunday, updated);
  expect(await read()).toMatchObject([{ day: sunday, task: { start: 1395, duration: 60 } }]);
  notes.delete(sunday);
  notes.set(saturday, updated);
  expect(await read()).toMatchObject([{ day: saturday, task: { name: "Late" } }]);
  notes.clear();
  expect(await read()).toEqual([]);
  expect(service.getPlan(sunday)).toEqual([]);
  expect(createNoteFor).not.toHaveBeenCalled();
  expect(process).not.toHaveBeenCalled();
  expect(plugin.saveData).not.toHaveBeenCalled();
});

it("offers Copy and Paste here on touch without opening a draft or changing existing blocks", async () => {
  const { plugin, notes } = fixture();
  await plugin.syncDay(sunday);
  const actions = plugin.blockClipboard.actions(true), task = plugin.getPlan(sunday)[0];
  plugin.showTaskMenu({ x: 0, y: 0 }, sunday, task, () => actions.copy(sunday, task));
  menuState.actions.get("Copy")!();
  const create = vi.fn(), paste = vi.spyOn(plugin, "addActivity").mockResolvedValue(true);
  const button = { addEventListener: vi.fn(), setAttribute: vi.fn(), ownerDocument: { body: { classList: { contains: () => true } } } };
  const tap = bindPaste(button as never, actions, sunday, 600, create);
  tap({ pointerType: "touch", clientX: 12, clientY: 16 } as PointerEvent);
  menuState.actions.get("Paste here")!();
  expect(paste).toHaveBeenCalledWith(sunday, expect.objectContaining({ start: 600, duration: 60 }), "- [ ] Child");
  expect(create).not.toHaveBeenCalled();
  expect(notes.get(sunday)).toBe(original);
  menuState.actions.get("Clear copy")!();
  tap({ pointerType: "touch" } as PointerEvent);
  expect(create).toHaveBeenCalledOnce();
});

it("opens a refreshed timed entry from its notice and stores only the minute locally", async () => {
  const { plugin } = upgradeFixture();
  const { Notice } = await import("obsidian");
  const open = vi.spyOn(plugin, "openActivityModal").mockImplementation(() => {});
  vi.spyOn(plugin, "generateRepeats").mockResolvedValue(undefined);
  vi.mocked(plugin.loadData).mockResolvedValue(configuration({ noteSource: "journals", journalName: "Personal", notifyAtStart: true }));
  Object.assign(plugin.app.workspace, { detachLeavesOfType: vi.fn() });
  Object.assign(plugin, { registerInterval: vi.fn() });
  Object.assign(plugin.app, { loadLocalStorage: vi.fn(), saveLocalStorage: vi.fn() });
  plugin.app.vault.cachedRead = plugin.app.vault.read;
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 6, 8, 59, 59));
  vi.stubGlobal("window", { setTimeout, clearTimeout, setInterval });
  try {
    await plugin.onload();
    const containerEl = new EventTarget();
    vi.mocked(Notice).mockImplementationOnce(class { containerEl = containerEl; } as never);
    vi.mocked(plugin.app.workspace.onLayoutReady).mock.calls[0][0]();
    await vi.advanceTimersByTimeAsync(1000);
    expect(Notice).toHaveBeenCalledWith(expect.stringContaining("Starting · Work"), 10000);
    expect(plugin.app.saveLocalStorage).toHaveBeenCalledWith("tasktime:last-notification-minute", Date.now());
    containerEl.dispatchEvent(new Event("click"));
    await vi.advanceTimersByTimeAsync(0);
    expect(open).toHaveBeenCalledWith(sunday, expect.objectContaining({ start: 540, duration: 60 }));
    plugin.onunload();
  } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
});
