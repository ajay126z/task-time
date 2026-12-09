import { beforeEach, expect, it, vi } from "vitest";
vi.mock("obsidian", () => ({ moment: vi.fn(() => ({ clone() { return this; }, startOf() { return this; }, format: () => "2026-12-07" })) }));
vi.mock("obsidian-daily-notes-interface", () => ({
  appHasWeeklyNotesPluginLoaded: vi.fn(() => true), WeeklyNotesFolderMissingError: class extends Error {},
  getAllWeeklyNotes: vi.fn(() => ({})), getWeeklyNote: vi.fn(), createWeeklyNote: vi.fn(),
}));
vi.mock("../src/integrations/journals", () => ({ weeklyJournalFile: vi.fn() }));
import { weeklyNote } from "../src/integrations/weekly-notes";
import { readWeeklyEntries, locateWeeklyEntry } from "../src/notes/weekly-store";
import { appHasWeeklyNotesPluginLoaded, WeeklyNotesFolderMissingError, getWeeklyNote, createWeeklyNote, getAllWeeklyNotes } from "obsidian-daily-notes-interface";
import { weeklyJournalFile } from "../src/integrations/journals";
const context = { app: {} as never, weeklyNoteSource: "periodic" as const, weeklyJournalName: "Weekly" };
beforeEach(() => { vi.clearAllMocks(); vi.mocked(getAllWeeklyNotes).mockReturnValue({}); vi.mocked(appHasWeeklyNotesPluginLoaded).mockReturnValue(true); });
it("reads Periodic weekly notes without creating them, and only creates on explicit request", async () => {
  const file = { path: "Weekly/2026-W50.md" } as never;
  vi.mocked(getWeeklyNote).mockReturnValue(null as never); vi.mocked(createWeeklyNote).mockResolvedValue(file);
  expect(await weeklyNote("2026-12-07", context)).toBeNull();
  expect(createWeeklyNote).not.toHaveBeenCalled();
  expect(await weeklyNote("2026-12-07", context, true)).toBe(file);
  vi.mocked(getAllWeeklyNotes).mockImplementation(() => { throw new WeeklyNotesFolderMissingError(); });
  expect(await weeklyNote("2026-12-07", context)).toBeNull();
  expect(await weeklyNote("2026-12-07", context, true)).toBe(file);
});
it("never falls back from Journals and rejects disabled Periodic weekly notes", async () => {
  vi.mocked(weeklyJournalFile).mockResolvedValue(null);
  expect(await weeklyNote("2026-12-07", { ...context, weeklyNoteSource: "journals" })).toBeNull();
  expect(getWeeklyNote).not.toHaveBeenCalled();
  expect(weeklyJournalFile).toHaveBeenCalledWith(context.app, "Weekly", "2026-12-07", false);
  vi.mocked(appHasWeeklyNotesPluginLoaded).mockReturnValue(false);
  await expect(weeklyNote("2026-12-07", context, true)).rejects.toThrow("Enable weekly notes");
  expect(createWeeklyNote).not.toHaveBeenCalled();
});
it("scopes dated, undated and timed entries to the heading and preserves raw children", () => {
  const text = "- [ ] Outside\n## Tasks\n- [ ] Dated 📅 2026-12-10\n  - [ ] Child\n- [ ] Undated\n```md\n- [ ] Example\n```\n- [ ] 10:00 - 11:00 Timed\n## Other\n- [ ] Outside again\n";
  const entries = readWeeklyEntries(text, "Tasks");
  expect(entries.map(e => e.name)).toEqual(["Dated 📅 2026-12-10", "Undated", "Timed"]);
  expect(entries[0].raw).toEqual(["- [ ] Dated 📅 2026-12-10", "  - [ ] Child"]);
  expect(locateWeeklyEntry("Intro\n" + text, "Tasks", entries[0]).line).toBe(entries[0].line + 1);
  expect(() => locateWeeklyEntry(text.replace("Dated", "Changed"), "Tasks", entries[0])).toThrow("changed");
  expect(readWeeklyEntries(text, "Missing")).toEqual([]);
});
