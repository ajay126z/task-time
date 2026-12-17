import { expect, it, vi } from "vitest";
import type { TFile, Vault } from "obsidian";
import { checkRepeatNote, createRepeatNote } from "../src/application/repeat-storage";
import { configuration } from "../src/core/config";
import { repeatNotePath } from "../src/core/repeat-path";
import { parseRepeatRules, REPEAT_NOTE_TEMPLATE } from "../src/notes/repeat-rules";
import { editedLines, readAllEntries } from "../src/notes/note-store";
import { repeatLink, withRepeatLink } from "../src/notes/repeat-link";

const monday = "2026-12-14", wednesday = "2026-12-16";
const link = { id: "demo", date: monday };
const task = "- [ ] 09:00 - 09:45 [[Plan]] #team ^ref";
const rule = (fields = "", entry = task) => [
  "```tasktime-repeat", "id: demo", "start: " + monday, "frequency: weekly", "days: MO,WE", ...fields ? [fields] : [],
  "", entry, "  - [ ] Outline", "  - Details", "```",
].join("\n");

it("keeps rules and occurrence data out of settings and defaults off", () => {
  expect(configuration(null)).toMatchObject({ repeatsEnabled: false, repeatNotePath: "" });
  const data = configuration({ repeatsEnabled: true, repeatNotePath: "Projects/Rules", repeatRules: [task], occurrences: [link] });
  expect(configuration(data)).toEqual(data);
  expect(data.repeatNotePath).toBe("Projects/Rules.md");
  expect(data).not.toHaveProperty("repeatRules");
  expect(data).not.toHaveProperty("occurrences");
});
it.each(["", "../file", "People/../file.md", "/etc/f", "folder/", "folder//file", ".obsidian/app.md", "a.txt", "x\\y", "x:\\file"])("rejects unsafe path %s", input => {
  expect(repeatNotePath(input)).toBe("");
});
it("excludes fenced examples, frontmatter and unrelated notes", () => {
  expect(parseRepeatRules(REPEAT_NOTE_TEMPLATE)).toEqual([]);
  expect(parseRepeatRules("---\n" + rule() + "\n---\nText")).toEqual([]);
  expect(readAllEntries(rule(), "TaskTime")).toEqual([]);
});
it.each([task, "- [ ] All day", "- 09:00 - 09:45 Meeting"])("reads a rule template without exposing it to the daily planner: %s", entry => {
  const [parsed] = parseRepeatRules(rule("interval: 2\ncount: 10\nsaved: " + monday + "->" + wednesday + "\nskipped: " + wednesday, entry).replaceAll("\n", "\r\n"));
  expect(parsed.template.children).toHaveLength(2);
  expect(parsed.template.raw[0]).toBe(entry);
  expect(parsed.interval).toBe(2);
  expect(parsed.saved.get(monday)).toBe(wednesday);
  expect(parsed.skipped.has(wednesday)).toBe(true);
});
it.each(["interval: 0", "count: -1", "unknown: no", "until: 2026-02-30", "id: other", "week-start: XX",
  "saved: " + monday + "\nskipped: " + monday, "count: 2\nuntil: 2027-01-01"])("rejects invalid fields %s", fields => {
  expect(() => parseRepeatRules(rule(fields))).toThrow("Line 1");
});
it("rejects duplicate IDs, broken fences, multiple parents and external recurrence", () => {
  expect(() => parseRepeatRules(rule() + "\n" + rule())).toThrow("Duplicate rule ID");
  expect(() => parseRepeatRules(rule().slice(0, -3))).toThrow("Unclosed");
  expect(() => parseRepeatRules(rule("", task + "\n" + task))).toThrow();
  expect(() => parseRepeatRules(rule("", task + " 🔁 every week"))).toThrow();
  expect(() => parseRepeatRules(rule().replace("MO,WE", "WE"))).toThrow();
});
it.each([task, "- [ ] All day ^ref", "- 09:00 - 09:45 Meeting ^ref"])("retains the original occurrence key on edits: %s", entry => {
  const line = withRepeatLink(entry, link);
  expect(line.endsWith("--> ^ref")).toBe(true);
  const [original] = readAllEntries("## TaskTime\n" + line + "\n  - [x] Child", "TaskTime");
  expect(original.name).not.toContain("<!--");
  const [edited, child] = editedLines(original, { ...original, name: "New name ^ref" }, "24h");
  expect(repeatLink(edited)).toEqual(link);
  expect(edited.endsWith("--> ^ref")).toBe(true);
  expect(child).toBe("  - [x] Child");
  expect(() => withRepeatLink(line, link)).toThrow();
});

function fixture() {
  const files = new Map<string, string>();
  const folders = new Set<string>();
  const create = vi.fn(async (path: string, text: string) => {
    if (files.has(path)) throw new Error("Path exists");
    files.set(path, text);
    return { path } as TFile;
  });
  const vault = {
    getAbstractFileByPath: (path: string) => files.has(path) ? { path } : null,
    getFolderByPath: (path: string) => folders.has(path),
    createFolder: async (path: string) => folders.add(path), create,
    read: async (file: TFile) => files.get(file.path)!,
  } as unknown as Vault;
  const note = { path: "Rules.md" } as TFile;
  const lookup = async (date: string) => files.has(date) ? { path: date } as TFile : null;
  return { files, folders, create, vault, note, lookup };
}
it("prompts before creating folders and refuses overwrite including a race with sync", async () => {
  const { vault, folders, files, create } = fixture();
  const name = "Plan/Work/Rules";
  expect(await createRepeatNote(vault, name, async () => false)).toBeNull();
  expect(folders.size).toBe(0);
  await expect(createRepeatNote(vault, name, async path => { files.set(path, "External"); return true; })).rejects.toThrow("already exists");
  expect(create).not.toHaveBeenCalled();
  expect(files.get(name + ".md")).toBe("External");
  const file = await createRepeatNote(vault, "Plan/Work/New", async () => true);
  expect(file?.path).toBe("Plan/Work/New.md");
  expect([...folders]).toEqual(["Plan", "Plan/Work"]);
  expect(create).toHaveBeenCalledWith("Plan/Work/New.md", REPEAT_NOTE_TEMPLATE);
});
it("audits moved, missing, duplicate and interrupted saves without rewriting any notes", async () => {
  const { files, create, vault, note, lookup } = fixture();
  const daily = "## TaskTime\n" + withRepeatLink(task, link);
  const check = () => checkRepeatNote(vault, note, "TaskTime", lookup);
  files.set(note.path, rule("saved: " + monday + "->" + wednesday));
  expect((await check()).issues[0]).toContain("Missing");
  files.set(wednesday, daily);
  expect(await check()).toEqual({ rules: 1, saved: 1, issues: [] });
  files.set(monday, daily);
  expect((await check()).issues.join(" ")).toContain("Duplicate");
  files.set(note.path, rule());
  expect((await check()).issues[0]).toContain("Unrecorded");
  expect(files.get(monday)).toBe(daily);
  expect(create).not.toHaveBeenCalled();
});
