import { describe, expect, it, vi } from "vitest";
import type { App, TFile } from "obsidian";
import { dailyJournals, journalDate, journalFile, weeklyJournals, weeklyJournalFile } from "../src/integrations/journals";
import { configuration } from "../src/core/config";

const file = { path: "Journals/2026/Nov/29 Sunday.md" } as TFile;
const note = { journal: "Personal", date: "2026-11-29", endDate: "2026-11-29", file };
function fixture() {
  const api = {
    apiVersion: 1,
    listJournals: vi.fn(async () => [{ name: "Personal", write: { type: "day" } }]),
    notesFor: vi.fn(async () => [note]),
    journalOf: vi.fn(async () => note),
    ensureNote: vi.fn(async () => ({ note })),
  };
  const app = { plugins: { plugins: { journals: { api } } } };
  return { api, app: app as unknown as App, raw: app };
}

describe("Journals public API adapter", () => {
  it("lists daily journals and resolves custom paths without guessing filenames", async () => {
    const { api, app } = fixture();
    expect(await dailyJournals(app)).toEqual(["Personal"]);
    expect(await journalFile(app, "Personal", note.date)).toBe(file);
    expect(api.notesFor).toHaveBeenCalledWith({ journal: "Personal", writeType: "day" }, note.date);
    expect(api.ensureNote).not.toHaveBeenCalled();
  });
  it("does not create missing notes during read-only sync", async () => {
    const { api, app } = fixture();
    api.notesFor.mockResolvedValue([]);
    expect(await journalFile(app, "Personal", note.date)).toBeNull();
    expect(api.ensureNote).not.toHaveBeenCalled();
  });
  it("delegates creation and templates to Journals without background prompts", async () => {
    const { api, app } = fixture();
    api.notesFor.mockResolvedValue([]);
    expect(await journalFile(app, "Personal", note.date, true)).toBe(file);
    expect(api.ensureNote).toHaveBeenCalledWith({ journal: "Personal", writeType: "day" }, note.date, { confirm: false, prompt: false });
  });
  it("recognizes selected daily notes and ignores other journals and conflict copies", async () => {
    const { api, app } = fixture();
    expect(await journalDate(app, "Personal", file)).toBe(note.date);
    api.journalOf.mockResolvedValue({ ...note, journal: "Work" });
    expect(await journalDate(app, "Personal", file)).toBeNull();
    api.journalOf.mockResolvedValue({ ...note, endDate: "2026-12-05" });
    expect(await journalDate(app, "Personal", file)).toBeNull();
    api.journalOf.mockResolvedValue(note);
    api.notesFor.mockResolvedValue([{ ...note, file: { path: "canonical.md" } as TFile }]);
    expect(await journalDate(app, "Personal", file)).toBeNull();
  });
  it("rejects missing selections, non-daily journals and ambiguous results", async () => {
    const { api, app } = fixture();
    await expect(journalFile(app, "", note.date)).rejects.toThrow("Choose a daily journal");
    api.listJournals.mockResolvedValue([{ name: "Personal", write: { type: "week" } }]);
    await expect(journalFile(app, "Personal", note.date)).rejects.toThrow("unavailable");
    api.listJournals.mockResolvedValue([{ name: "Personal", write: { type: "day" } }]);
    api.notesFor.mockResolvedValue([note, note]);
    await expect(journalFile(app, "Personal", note.date)).rejects.toThrow("multiple notes");
    expect(api.ensureNote).not.toHaveBeenCalled();
  });
  it("resolves the current API on each call and fails clearly if disabled", async () => {
    const { app, raw } = fixture();
    await journalFile(app, "Personal", note.date);
    raw.plugins.plugins.journals.api.apiVersion = 2;
    await expect(journalFile(app, "Personal", note.date)).rejects.toThrow("API v1");
    await expect(dailyJournals({} as App)).rejects.toThrow("API v1");
  });
  it("asks users to answer creation questions in Journals", async () => {
    const { api, app } = fixture();
    api.notesFor.mockResolvedValue([]);
    api.ensureNote.mockRejectedValue({ code: "prompts-required" });
    await expect(journalFile(app, "Personal", note.date, true)).rejects.toThrow("answer its questions");
  });

});

it("allows Journals questions for explicitly confirmed creation", async () => {
  const { api, app } = fixture();
  api.notesFor.mockResolvedValue([]);
  expect(await journalFile(app, "Personal", note.date, true, true)).toBe(file);
  expect(api.ensureNote).toHaveBeenCalledWith({ journal: "Personal", writeType: "day" }, note.date, { confirm: false, prompt: true });
});
it("propagates cancellation of Journals questions without a fallback note", async () => {
  const { api, app } = fixture();
  api.notesFor.mockResolvedValue([]);
  api.ensureNote.mockRejectedValue({ code: "aborted" });
  await expect(journalFile(app, "Personal", note.date, true, true)).rejects.toEqual({ code: "aborted" });
});

it("resolves weekly Journals periods and delegates confirmed creation with template prompts", async () => {
  const { api, app } = fixture();
  const weekly = { journal: "Personal", date: "2026-12-07", endDate: "2026-12-13", file };
  api.listJournals.mockResolvedValue([{ name: "Personal", write: { type: "week" } }]);
  api.notesFor.mockResolvedValue([weekly]);
  expect(await weeklyJournals(app)).toEqual(["Personal"]);
  expect(await weeklyJournalFile(app, "Personal", "2026-12-07")).toBe(file);
  expect(api.notesFor).toHaveBeenLastCalledWith({ journal: "Personal", writeType: "week" }, "2026-12-07");
  api.notesFor.mockResolvedValue([]); api.ensureNote.mockResolvedValue({ note: weekly });
  expect(await weeklyJournalFile(app, "Personal", "2026-12-07")).toBeNull();
  expect(api.ensureNote).not.toHaveBeenCalled();
  expect(await weeklyJournalFile(app, "Personal", "2026-12-07", true)).toBe(file);
  expect(api.ensureNote).toHaveBeenCalledWith({ journal: "Personal", writeType: "week" }, "2026-12-07", { confirm: false, prompt: true });
});
it("rejects mismatched and ambiguous weekly Journals periods", async () => {
  const { api, app } = fixture();
  api.listJournals.mockResolvedValue([{ name: "Personal", write: { type: "week" } }]);
  api.notesFor.mockResolvedValue([{ ...note, date: "2026-12-06", endDate: "2026-12-12" }]);
  await expect(weeklyJournalFile(app, "Personal", "2026-12-07")).rejects.toThrow("week start");
  api.notesFor.mockResolvedValue([note, note]);
  await expect(weeklyJournalFile(app, "Personal", "2026-12-07")).rejects.toThrow("multiple");
  expect(api.ensureNote).not.toHaveBeenCalled();
});
