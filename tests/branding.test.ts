import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { configuration, DATA_VERSION } from "../src/core/config";
import { DEFAULT_NOTE_HEADING } from "../src/notes/note";
import { readAllEntries } from "../src/notes/note-store";

it("uses TaskTime branding and the standalone plugin identity", () => {
  const manifest = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
  expect(manifest.name).toBe("TaskTime");
  expect(manifest.id).toBe("tasktime");
  expect(DATA_VERSION).toBe(9);
});
it("reads TaskTime and configured custom headings while retaining saved settings", () => {
  expect(DEFAULT_NOTE_HEADING).toBe("TaskTime");
  expect(configuration(null).noteHeading).toBe("TaskTime");
  for (const noteHeading of ["TaskTime", "My schedule"]) {
    const saved = configuration({ noteHeading, noteSource: "journals", journalName: "Personal", weeklyTasksEnabled: true,
      weeklyNoteSource: "journals", weeklyJournalName: "Weekly", weeklyTaskHeading: "Plan", weekStartsOn: 6,
      dayLayout: "vertical", weekLayout: "list", gridInterval: 15, gridDarkVisibility: 70 });
    expect(configuration(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
    const text = `## ${noteHeading}\n- [ ] 09:00 - 10:00 Work #priority/high\n  - [ ] Child\n`;
    const tasks = readAllEntries(text, saved.noteHeading);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({ start: 540, duration: 60, children: [{ text: "Child", checked: false }] });
  }
});
