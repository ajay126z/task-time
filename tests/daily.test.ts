import { expect, it, vi } from "vitest";
import type { App, TFile } from "obsidian";
vi.mock("obsidian", () => ({ TFile: class {}, moment: vi.fn(() => ({})) }));
vi.mock("obsidian-daily-notes-interface", () => ({
  createDailyNote: vi.fn(), getAllDailyNotes: vi.fn(() => ({})), getDailyNote: vi.fn(), getDateFromFile: vi.fn(),
}));
vi.mock("../src/integrations/journals", () => ({ journalFile: vi.fn(), journalDate: vi.fn() }));
import { createNoteFor, dateOfNote, findDailyNote } from "../src/integrations/daily";
import { journalFile, journalDate } from "../src/integrations/journals";
import { createDailyNote, getDailyNote, getDateFromFile } from "obsidian-daily-notes-interface";

it("routes every journal operation to Journals and never falls back to another provider", async () => {
  vi.clearAllMocks();
  const context = { app: {} as App, noteSource: "journals" as const, journalName: "Personal" };
  const file = { path: "daily.md" } as TFile;
  vi.mocked(journalFile).mockResolvedValue(null);
  vi.mocked(journalDate).mockResolvedValue("2026-11-29");
  expect(await findDailyNote("2026-11-29", context)).toBeNull();
  await createNoteFor("2026-11-29", context);
  expect(await dateOfNote(file, context)).toBe("2026-11-29");
  expect(journalFile).toHaveBeenCalledWith(context.app, "Personal", "2026-11-29", true, false);
  expect(createDailyNote).not.toHaveBeenCalled();
  expect(getDailyNote).not.toHaveBeenCalled();
  expect(getDateFromFile).not.toHaveBeenCalled();
});
it("keeps the Daily Notes / Periodic Notes adapter available", async () => {
  vi.clearAllMocks();
  const file = { path: "daily.md" } as TFile;
  const context = { app: {} as App, noteSource: "daily" as const, journalName: "" };
  vi.mocked(getDailyNote).mockReturnValue(file);
  expect(await findDailyNote("2026-11-29", context)).toBe(file);
  expect(journalFile).not.toHaveBeenCalled();
});
