import { expect, it, vi } from "vitest";
import type { App, TFile } from "obsidian";
import { journalPeriod } from "../src/integrations/journals";
import { TaskService } from "../src/application/task-service";
import { configuration } from "../src/core/config";
import { addDays } from "../src/domain/plan";
import { readAllEntries } from "../src/notes/note-store";
import { findOverlap } from "../src/domain/plan";

vi.mock("obsidian", () => ({ Notice: vi.fn() }));
vi.mock("../src/integrations/daily", () => ({ findDailyNote: async (day: string) => ({ path: day + ".md" }) }));
vi.mock("../src/integrations/weekly-notes", () => ({ weeklyNote: async (day: string) => ({ path: "week-" + day + ".md" }) }));
vi.mock("../src/integrations/journals", () => ({ journalPeriod: vi.fn() }));
vi.mock("../src/ui/confirm-note", () => ({ confirmDailyNoteCreation: vi.fn() }));

const first = "2026-01-01";
function vaultFixture(repeats = false) {
  const data = configuration({ repeatsEnabled: repeats, repeatNotePath: "Rules.md" });
  const notes = new Map<string, string>();
  const read = vi.fn(async (file: TFile) => notes.get(file.path) ?? "");
  const app = { vault: { read, getFileByPath: (path: string) => ({ path }) } } as unknown as App;
  const onChange = vi.fn();
  const service = new TaskService({ getApp: () => app, getData: () => data, onChange });
  return { service, notes, read, onChange, data };
}

it("targets edits in a 10,000-note vault and ignores unchanged and unrelated Markdown", async () => {
  const { service, notes, read, onChange } = vaultFixture();
  const days = Array.from({ length: 10000 }, (_, i) => addDays(first, i));
  for (const day of days) notes.set(day + ".md", "- [ ] " + day);
  const start = performance.now();
  await service.syncDays(days);
  const loaded = performance.now();
  expect(read).toHaveBeenCalledTimes(days.length);
  expect(onChange).toHaveBeenCalledTimes(1);
  read.mockClear();
  onChange.mockClear();
  await service.syncModified(new Set(["unrelated.md"]));
  expect(read).not.toHaveBeenCalled();
  const path = first + ".md";
  notes.set(path, notes.get(path) + "\nUnrelated prose");
  await service.syncModified(new Set([path]));
  expect(onChange).not.toHaveBeenCalled();
  notes.set(path, "- [ ] Changed\n  - [ ] Child");
  const edit = performance.now();
  await service.syncModified(new Set([path]));
  const elapsed = performance.now() - edit;
  expect(read).toHaveBeenCalledTimes(2);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(new Set([first]));
  expect(service.getAllDay(first)[0].name).toBe("Changed");
  console.info("10k cached days (ms)", { cold: loaded - start, singleEdit: elapsed });
});

it("parses 5,000 parents with 15,000 child lines", () => {
  const text = Array.from({ length: 5000 }, (_, i) => "- [ ] Task " + i + "\n  - [ ] One\n  - Two\n  - Three").join("\n");
  const start = performance.now();
  const entries = readAllEntries(text, "TaskTime");
  console.info("20k lines (ms)", performance.now() - start);
  expect(entries).toHaveLength(5000);
  expect(entries[4999].children).toHaveLength(3);
});

it("reuses a 42-day projection of 500 daily series and invalidates it when rules change", async () => {
  const { service, notes, onChange } = vaultFixture(true);
  const days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  const rules = Array.from({ length: 500 }, (_, i) => [
    "```tasktime-repeat", "id: series-" + i, "start: " + first, "frequency: daily", "",
    "- [ ] 09:00 - 10:00 Entry " + i, "```",
  ].join("\n")).join("\n");
  notes.set("Rules.md", rules);
  const project = async () => {
    await service.syncDays(days);
    return days.map(day => service.getPlan(day));
  };
  const start = performance.now();
  const cold = await project();
  const loaded = performance.now();
  const warm = await project();
  console.info("21k repeat projections (ms)", { cold: loaded - start, warm: performance.now() - loaded });
  expect(cold.flat()).toHaveLength(21000);
  expect(warm[41][499]).toBe(cold[41][499]);
  expect(onChange).toHaveBeenCalledTimes(1);
  notes.set("Rules.md", rules.replace("09:00 - 10:00", "10:00 - 11:00"));
  await service.syncModified(new Set(["Rules.md"]));
  const plan = service.getPlan(first);
  for (const item of plan) {
    expect(!!item.repeat?.conflict).toBe(!!findOverlap(plan, item.start, item.duration, item.id));
  }
  expect(onChange).toHaveBeenCalledTimes(2);
});

it("routes weekly edits and Journals date remapping to the previous and new periods", async () => {
  const { service, data, notes, onChange, read } = vaultFixture();
  const next = addDays(first, 1);
  Object.assign(data, { noteSource: "journals", journalName: "QA", weeklyTasksEnabled: true, weekStartsOn: 4, weeklyTaskHeading: "Tasks" });
  notes.set(first + ".md", "- [ ] Before");
  await service.syncDays([first, next]);
  onChange.mockClear();
  read.mockClear();
  vi.mocked(journalPeriod).mockResolvedValue(null);
  const weekly = "week-" + first + ".md";
  notes.set(weekly, "## Tasks\n- [ ] Weekly");
  await service.syncModified(new Set([weekly]));
  expect(read).toHaveBeenCalledOnce();
  expect(onChange).toHaveBeenCalledWith(new Set(["weekly:" + first]));
  notes.delete(first + ".md");
  notes.set(next + ".md", "- [ ] Moved");
  vi.mocked(journalPeriod).mockResolvedValue({ date: next, endDate: next, journal: "QA", file: null });
  await service.syncModified(new Set([first + ".md"]));
  expect(onChange).toHaveBeenLastCalledWith(new Set([first, next]));
  expect(service.getAllDay(first)).toHaveLength(0);
  expect(service.getAllDay(next)[0].name).toBe("Moved");
});
