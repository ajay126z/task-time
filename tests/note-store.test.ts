import { expect, it } from "vitest";
import { appendEntry, editedLines, locateEntry, readEntries, replaceEntry } from "../src/notes/note-store";
import { parseNoteBlock, serializeNoteBlock } from "../src/notes/note";
import { configuration, legacyArchive } from "../src/core/config";
import { weekDays } from "../src/domain/weekly";
import { priorityFromTitle, withPriority } from "../src/domain/priority";

it("reads Tasks and Day Planner time ranges without interpreting their metadata", () => {
  const text = '# Day\n## Schedule\n- [ ] #task 09:00 - 10:00 Work 📅 2026-12-06 🔁 every week ^work\n- [x] 11:00 AM to 12:00 PM Done #priority/high\n- [ ] Untimed\n```md\n- [ ] 13:00 - 14:00 Example\n```\n## Other\n- [ ] 15:00 - 16:00 Elsewhere\n';
  const entries = readEntries(text, "Schedule");
  expect(entries).toHaveLength(2);
  expect(entries[0].name).toBe("#task Work 📅 2026-12-06 🔁 every week ^work");
  expect(entries[1]).toMatchObject({ start: 660, duration: 60, done: true });
});
it("edits only the selected entry, preserving CRLF, child checklists and prose", () => {
  const text = 'Preamble\r\n## TaskTime\r\n- [ ] 09:00 - 10:00 Work #priority/high <!-- other: keep -->\r\n  - [ ] Child\r\n\r\n  More detail\r\nUnrelated prose\r\n- [ ] Untimed\r\n## Next\r\nKeep\r\n';
  const entry = readEntries(text, "TaskTime")[0];
  const next = replaceEntry(text, entry, editedLines(entry, { ...entry, start: 600, done: true }, "24h"));
  expect(next).toBe(text.replace('- [ ] 09:00 - 10:00', '- [x] 10:00 - 11:00'));
  expect(replaceEntry(text, entry, null)).toBe('Preamble\r\n## TaskTime\r\nUnrelated prose\r\n- [ ] Untimed\r\n## Next\r\nKeep\r\n');
});
it("rejects stale or ambiguous edits while tolerating unrelated note changes", () => {
  const text = "## TaskTime\n- [ ] 09:00 - 10:00 Work\n";
  const entry = readEntries(text, "TaskTime")[0];
  expect(locateEntry("New prose\n" + text, "TaskTime", entry).line).toBe(2);
  expect(() => locateEntry(text.replace("Work", "Changed"), "TaskTime", entry)).toThrow("changed");
  expect(() => locateEntry(text + entry.raw.join("\n"), "TaskTime", entry)).toThrow("ambiguous");
});
it("adds a missing section only on an explicit edit and preserves unrelated entries", () => {
  const text = "# Journal\nThoughts\n";
  expect(readEntries(text, "Schedule")).toEqual([]);
  expect(appendEntry(text, "Schedule", ["- [ ] 09:00 - 10:00 Work"])).toBe(text + "\n## Schedule\n- [ ] 09:00 - 10:00 Work\n");
});
it("round-trips midnight and ignores invalid or untimed ranges", () => {
  const block = { name: "Late", start: 1410, duration: 30 };
  for (const fmt of ["12h", "24h"] as const) expect(parseNoteBlock(serializeNoteBlock(block, fmt))).toMatchObject(block);
  for (const line of ["- [ ] 09:00 Work", "- [ ] 25:00 - 26:00 Invalid", "- [ ] 09:00 - 08:00 Invalid"]) expect(parseNoteBlock(line)).toBeNull();
});
it("keeps configuration only and makes legacy task data recoverable in Markdown", () => {
  const raw = { ...configuration(null), tasks: [{ title: "Inbox item", notes: "Do not lose this" }], blocks: { "2026-12-06": [{ taskId: "old", start: 540 }] }, synced: { old: [] }, notify: true };
  const clean = configuration(raw);
  expect(clean).toEqual(configuration(null));
  expect(legacyArchive(raw)).toContain("Inbox item");
  expect(legacyArchive(raw)).toContain("Do not lose this");
  expect(legacyArchive(clean)).toBeNull();
});
it("preserves provider and layout preferences without importing legacy task fields", () => {
  expect(configuration({ noteSource: "journals", journalName: "Personal", ringHours: 24, dayLayout: "vertical", weekLayout: "horizontal" })).toMatchObject({ noteSource: "journals", journalName: "Personal", ringHours: 24, dayLayout: "vertical", weekLayout: "horizontal" });
});
it("keeps configurable week boundaries and priorities stored as tags", () => {
  expect(weekDays("2026-12-06", 1)).toEqual(["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
  expect(weekDays("2026-12-06", 6)[0]).toBe("2026-12-05");
  const tags = configuration(null).priorityTags;
  expect(priorityFromTitle("Work #priority/high/sub", tags)).toBeUndefined();
  expect(withPriority("Work #priority/low", "high", tags)).toBe("Work #priority/high");
});

it("preserves leading tags and trailing block references when moving or completing", () => {
  const text = "## TaskTime\n* [ ] #task 09:00 – 10:00 Work 📅 2026-12-06 ^work\n";
  const entry = readEntries(text, "TaskTime")[0];
  expect(editedLines(entry, { ...entry, start: 600, done: true }, "24h")[0])
    .toBe("* [x] #task 10:00 - 11:00 Work 📅 2026-12-06 ^work");
  expect(editedLines(entry, { ...entry, done: true }, "24h")[0])
    .toBe("* [x] #task 09:00 – 10:00 Work 📅 2026-12-06 ^work");
});

it("defaults missing or invalid heading preferences to H2 without a separator", () => {
  for (const saved of [null, { dailyHeadingLevel: 0, weeklyHeadingLevel: 7, dailyHeadingSeparator: "true" }]) {
    expect(configuration(saved)).toMatchObject({
      dailyHeadingLevel: 2, weeklyHeadingLevel: 2, dailyHeadingSeparator: false, weeklyHeadingSeparator: false,
    });
  }
});

it.each([1, 2, 3, 4, 5, 6] as const)("creates an H%i section once and preserves CRLF", level => {
  const first = appendEntry("Journal\r\n", "Schedule", ["- [ ] 09:00 - 10:00 Work"], { level, separator: true });
  expect(first).toBe(`Journal\r\n\r\n---\r\n\r\n${"#".repeat(level)} Schedule\r\n- [ ] 09:00 - 10:00 Work\r\n`);
  const next = appendEntry(first, "Schedule", ["- [ ] 10:00 - 11:00 Call"], { level: 3, separator: true });
  expect(next).toBe(first + "- [ ] 10:00 - 11:00 Call\r\n");
  expect(readEntries(next, "Schedule")).toHaveLength(2);
});

it("avoids frontmatter ambiguity and reuses a template separator", () => {
  const add = (text: string) => appendEntry(text, "Tasks", ["- [ ] Work"], { level: 4, separator: true });
  expect(add("")).toBe("#### Tasks\n- [ ] Work\n");
  expect(add("# Journal\n\n---\n\n")).toBe("# Journal\n\n---\n\n#### Tasks\n- [ ] Work\n");
  expect(add("---\ntags: [daily]\n---\n")).toBe("---\ntags: [daily]\n---\n\n#### Tasks\n- [ ] Work\n");
  expect(add("### Tasks\n\n## Other\n")).toBe("### Tasks\n- [ ] Work\n\n## Other\n");
});
