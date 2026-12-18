import { expect, it, vi } from "vitest";
import type { App, TFile } from "obsidian";
import { configuration } from "../src/core/config";
import { TaskService } from "../src/application/task-service";
import { parseRepeatRules } from "../src/notes/repeat-rules";
import { validOccurrence } from "../src/notes/repeat-record";
import { checkRepeatNote } from "../src/application/repeat-storage";

const daily = vi.hoisted(() => ({ lookup: vi.fn(), confirm: vi.fn(), create: vi.fn() }));
vi.mock("obsidian", () => ({ Notice: vi.fn() }));
vi.mock("../src/integrations/daily", () => ({ findDailyNote: daily.lookup, createNoteFor: daily.create }));
vi.mock("../src/integrations/weekly-notes", () => ({ weeklyNote: vi.fn() }));
vi.mock("../src/ui/confirm-note", () => ({ confirmDailyNoteCreation: daily.confirm }));

const start = "2026-12-31", next = "2027-01-01", path = "Plan/Repeats.md";
const ref = { id: "walk", date: start };
const task = { allDay: true, duration: 0, start: 0, name: "Walk [[Park]] #out" };
const template = ["# Repeats", "", "```tasktime-repeat", "id: walk", "start: " + start, "frequency: daily", "",
  "- [ ] Walk [[Park]] #out", "  - [ ] Boots", "```", "Keep me", ""].join("\r\n");

function fixture() {
  vi.clearAllMocks();
  const data = configuration({ repeatsEnabled: true, repeatNotePath: path });
  const files = new Map([[path, template], [start, "# Original\n"], [next, "# Destination\n"]]);
  const file = (path: string) => ({ path } as TFile);
  const lookup = async (day: string) => files.has(day) ? file(day) : null;
  daily.lookup.mockImplementation(lookup);
  daily.confirm.mockResolvedValue(false);
  const fault = { before: 0, after: 0, concurrent: 0 };
  let writes = 0;
  const process = vi.fn(async (f: TFile, change: (before: string) => string) => {
    const step = ++writes;
    if (step === fault.before) throw new Error("interrupted before write");
    if (step === fault.concurrent) files.set(f.path, files.get(f.path)! + "External change\n");
    files.set(f.path, change(files.get(f.path)!));
    if (step === fault.after) throw new Error("lost acknowledgement");
  });
  const app = { vault: { process, getFileByPath: file, read: async (f: TFile) => files.get(f.path)! } } as unknown as App;
  const restart = () => new TaskService({ getApp: () => app, getData: () => data, onChange() {} });
  const service = restart();
  const check = () => checkRepeatNote(app.vault, file(path), data.noteHeading, lookup);
  const save = () => service.saveRepeatCopy(ref, start, task, "- [ ] Boots");
  const move = () => service.moveTaskToDate(start, service.getAllDay(start)[0].id, next);
  return { data, files, fault, process, restart, service, save, move, check };
}
const yes = async () => true;
it("serializes concurrent retries and rejects a moved or skipped original after restart", async () => {
  const f = fixture();
  expect(await Promise.all([f.save(), f.save()])).toEqual([true, false]);
  expect(await f.move()).toBe(true);
  expect(f.files.get(path)).toContain("saved: " + start + "->" + next + "\r\n\r\n");
  expect(f.files.get(next)).toContain("[[Park]] #out");
  expect(f.files.get(next)).toContain("  - [ ] Boots");
  expect((await f.check()).issues).toEqual([]);
  const again = f.restart();
  expect(await again.saveRepeatCopy(ref, start, task)).toBe(false);
  await again.syncDay(next);
  expect(await again.deleteActivity(next, again.getAllDay(next)[0].id)).toBe(true);
  expect(f.files.get(path)).toBe(template.replace("frequency: daily", "frequency: daily\r\nskipped: " + start));
  expect(await f.restart().saveRepeatCopy(ref, start, task)).toBe(false);
  expect((await f.check()).issues).toEqual([]);
});

it.each([1, 2, 3])("rolls back an interrupted new save at write %i", async step => {
  const f = fixture();
  const before = new Map(f.files);
  f.fault.before = step;
  expect(await f.save()).toBe(false);
  expect(f.files).toEqual(before);
  expect(await f.save()).toBe(true);
});
it.each([1, 2, 3, 4])("rolls back an interrupted cross-year move at write %i", async step => {
  const f = fixture();
  await f.save();
  const before = new Map(f.files);
  f.fault.before = 3 + step;
  expect(await f.move()).toBe(false);
  expect(f.files).toEqual(before);
  expect(await f.move()).toBe(true);
});
it.each([1, 2])("recovers new saves after losing acknowledgement at write %i", async step => {
  const f = fixture();
  f.fault.after = step;
  expect(await f.save()).toBe(false);
  const staged = new Map(f.files);
  expect((await f.check()).issues.join()).toContain("Interrupted");
  const again = f.restart();
  await again.recoverRepeat(async () => false);
  expect(f.files).toEqual(staged);
  await again.recoverRepeat(yes);
  expect(f.files.get(path)).not.toContain("pending:");
  expect(f.files.get(start)).toBe(staged.get(start));
  expect(await again.saveRepeatCopy(ref, start, task)).toBe(step === 1);
  expect((await f.check()).issues).toEqual([]);
});
it("retains both copies for review after an interruption between destination and source writes", async () => {
  const f = fixture(); await f.save();
  f.fault.after = 5;
  await f.move();
  const staged = new Map(f.files);
  await expect(f.restart().recoverRepeat(yes)).rejects.toThrow("Both notes");
  expect(f.files).toEqual(staged);
  expect(await f.save()).toBe(false);
  f.files.set(start, "# Original\n"); // explicit manual choice
  await f.restart().recoverRepeat(yes);
  expect((await f.check()).issues).toEqual([]);
  expect(f.files.get(path)).toContain(start + "->" + next);
});
it("requires the same provider, refuses changed snapshots and recovers only the surviving destination", async () => {
  const f = fixture(); await f.save();
  f.fault.after = 6;
  await f.move();
  f.data.noteSource = "journals";
  await expect(f.restart().recoverRepeat(yes)).rejects.toThrow("Provider");
  f.data.noteSource = "daily";
  await expect(f.restart().recoverRepeat(async () => {
    f.files.set(next, f.files.get(next)! + "External edit\n"); return true;
  })).rejects.toThrow("changed");
  expect(f.files.get(path)).toContain("pending:");
  await f.restart().recoverRepeat(yes);
  expect(f.files.get(next)).toContain("External edit");
  expect((await f.check()).issues).toEqual([]);
});
it("preserves synced edits and the original on conflicts", async () => {
  const f = fixture(); await f.save();
  f.fault.concurrent = 6;
  expect(await f.move()).toBe(false);
  expect(f.files.get(start)).toContain("External change");
  expect(f.files.get(next)).toBe("# Destination\n");
  expect((await f.check()).issues).toEqual([]);
});
it("never creates a missing day after cancellation or while disabled", async () => {
  const f = fixture(); f.files.delete(start);
  f.data.repeatsEnabled = false;
  expect(await f.save()).toBe(false);
  expect(daily.confirm).not.toHaveBeenCalled();
  f.data.repeatsEnabled = true;
  expect(await f.save()).toBe(false);
  expect(daily.confirm).toHaveBeenCalledOnce();
  expect(daily.create).not.toHaveBeenCalled();
  expect(f.process).not.toHaveBeenCalled();
});
it("validates single occurrence identities across sparse months and anchored weeks", () => {
  const [month] = parseRepeatRules(template.replace("daily", "monthly\r\ncount: 3"));
  expect(validOccurrence(month, "2027-03-31")).toBe(true);
  expect(validOccurrence(month, "2027-05-31")).toBe(false);
  expect(validOccurrence(month, "2027-02-28")).toBe(false);
  const [week] = parseRepeatRules(template.replace("daily", "weekly\r\ndays: MO,TH\r\ninterval: 2\r\ncount: 2"));
  expect(validOccurrence(week, "2027-01-04")).toBe(false);
  expect(validOccurrence(week, "2027-01-11")).toBe(true);
  expect(validOccurrence(week, "2027-01-14")).toBe(false);
});

it("refuses an unregistered copy on either endpoint and conflicting identities", async () => {
  const f = fixture();
  const marker = "- [ ] Walk <!-- tasktime:repeat=walk;date=2026-12-31 -->\n";
  f.files.set(start, marker);
  expect(await f.save()).toBe(false);
  expect(await f.service.saveRepeatCopy(ref, next, task)).toBe(false);
  expect(await f.service.saveRepeatCopy({ ...ref, id: "other" }, next, task)).toBe(false);
  expect(f.process).not.toHaveBeenCalled();
});

it("recovers deletion as a skip after a restart without resurrecting the entry", async () => {
  const f = fixture(); await f.save();
  f.fault.after = 5;
  await f.service.deleteActivity(start, f.service.getAllDay(start)[0].id);
  expect(f.files.get(path)).toContain("pending:");
  await f.restart().recoverRepeat(yes);
  expect(f.files.get(path)).toContain("skipped: " + start);
  expect(await f.save()).toBe(false);
  expect((await f.check()).issues).toEqual([]);
});

it("does not retry a moved copy into a missing note or overwrite a changed rule", async () => {
  const f = fixture(); await f.save();
  expect(await f.service.saveRepeatCopy(ref, "2027-02-01", task)).toBe(false);
  expect(daily.confirm).not.toHaveBeenCalled();
  f.fault.concurrent = 7;
  expect(await f.move()).toBe(false);
  expect(f.files.get(path)).toContain("External change");
  expect(f.files.get(start)).toContain("Boots");
  expect(f.files.get(next)).toBe("# Destination\n");
  await f.restart().recoverRepeat(yes);
  expect(f.files.get(path)).toContain("External change");
  expect((await f.check()).issues).toEqual([]);
});

it("does not lose the only surviving copy if restoring the source fails", async () => {
  const f = fixture(); await f.save();
  f.fault.before = 7;
  f.fault.concurrent = 8;
  expect(await f.move()).toBe(false);
  expect(f.files.get(next)).toContain("Boots");
  expect(f.files.get(start)).toContain("External change");
  expect(f.files.get(path)).toContain("pending:");
  await f.restart().recoverRepeat(yes);
  expect((await f.check()).issues).toEqual([]);
});

it("keeps the committed record after an acknowledgement failure on the final write", async () => {
  const f = fixture();
  f.fault.after = 3;
  await f.save();
  expect(f.files.get(path)).toContain("saved: " + start);
  expect(await f.restart().saveRepeatCopy(ref, start, task)).toBe(false);
  expect((await f.check()).issues).toEqual([]);
});

it("reports exceptions outside the actual weekly cadence", async () => {
  const f = fixture();
  f.files.set(path, template.replace("frequency: daily", "frequency: weekly\r\nskipped: " + next));
  expect((await f.check()).issues.join()).toContain("outside the schedule");
});

it("preserves a timed event's identity, metadata and nested items during a cross-month move", async () => {
  const f = fixture();
  f.files.set(path, template.replace("- [ ] Walk", "- 09:00 - 09:30 Walk"));
  const event = { name: "Walk [[Park]] #out", start: 540, duration: 30, plainBullet: true };
  expect(await f.service.saveRepeatCopy(ref, start, event, "- [x] Boots")).toBe(true);
  const id = f.service.getPlan(start)[0].id;
  const before = new Map(f.files);
  expect(await f.service.moveTaskToDate(start, id, next)).toBe(false);
  expect(f.files).toEqual(before);
  f.files.set(path, f.files.get(path)!.replace("frequency: daily", "frequency: daily\r\nskipped: " + next));
  expect(await f.service.moveTaskToDate(start, id, next)).toBe(true);
  const again = f.restart();
  await again.syncDay(next);
  await again.syncDay(start);
  expect(again.getPlan(start)).toEqual([]);
  expect(again.getPlan(next)).toHaveLength(1);
  expect(again.getPlan(next)[0]).toMatchObject({ ...event, children: [{ checked: true }] });
  expect(f.files.get(next)).toContain("date=" + start);
  expect((await f.check()).issues).toEqual([]);
});

it("refuses to infer a destination if neither copy survives or the provider loses a note", async () => {
  const f = fixture(); await f.save();
  f.fault.after = 6;
  await f.move();
  f.files.set(next, "# Empty\n");
  const confirm = vi.fn(yes);
  await expect(f.restart().recoverRepeat(confirm)).rejects.toThrow("Neither note");
  f.files.delete(start);
  await expect(f.restart().recoverRepeat(confirm)).rejects.toThrow("Provider");
  expect(confirm).not.toHaveBeenCalled();
  expect(f.files.get(path)).toContain("pending:");
});

it("does not overwrite the rule note if another editor changes it during confirmation", async () => {
  const f = fixture();
  f.fault.after = 2;
  await f.save();
  await expect(f.restart().recoverRepeat(async () => {
    f.files.set(path, f.files.get(path)! + "External note\n");
    return true;
  })).rejects.toThrow("changed");
  expect(f.files.get(path)).toContain("External note");
  expect(f.files.get(path)).toContain("pending:");
});

it.each(["", "../bad", "bad id", "a".repeat(81)])("refuses malformed occurrence ID %s", async id => {
  const f = fixture();
  expect(await f.service.saveRepeatCopy({ id, date: start }, start, task)).toBe(false);
  expect(f.process).not.toHaveBeenCalled();
});

it.each(["daily", "journals"] as const)("browses a month and overlapping short weeks without writes via %s", async provider => {
  const f = fixture();
  f.data.noteSource = provider;
  f.files.set(path, template.replace("frequency: daily", "frequency: weekly\ndays: MO,TU,WE,TH,FR")
    .replace("- [ ] Walk", "- 09:00 - 10:00 Walk"));
  const before = new Map(f.files);
  const days = Array.from({ length: 31 }, (_, i) => "2027-01-" + String(i + 1).padStart(2, "0"));
  await f.service.syncDay(next);
  for (let i = 0; i < 9; i += 3) await f.service.syncDays(days.slice(i, i + 3));
  await f.service.syncDays([...days, ...days]);
  const month = days.flatMap(day => f.service.getPlan(day));
  expect(month).toHaveLength(21);
  expect(new Set(month.map(item => item.id)).size).toBe(21);
  expect(month[0]).toMatchObject({ plainBullet: true, name: task.name, start: 540, repeat: { projected: true } });
  expect(await f.service.markBlockDone(next, month[0].id)).toBe(false);
  expect(f.files).toEqual(before);
  expect(f.process).not.toHaveBeenCalled();
  expect(daily.confirm).not.toHaveBeenCalled();
  expect(daily.create).not.toHaveBeenCalled();
});

it("keeps an independently unchecked checklist, suppresses a moved original across restarts and respects disable", async () => {
  const f = fixture();
  await f.save();
  await f.move();
  const service = f.restart();
  await service.syncDays([start, next]);
  expect(service.getAllDay(start)).toEqual([]);
  const [saved, planned] = service.getAllDay(next);
  expect(saved.repeat?.projected).toBe(false);
  expect(planned.repeat?.projected).toBe(true);
  expect(await service.markBlockDone(next, planned.id)).toBe(true);
  expect(await service.markChildDone(next, saved.id, 1, true)).toBe(true);
  expect(service.getAllDay(next).map(a => a.children?.[0].checked)).toEqual([true, false]);
  f.data.repeatsEnabled = false;
  await service.syncAll();
  expect(service.getAllDay(next)).toHaveLength(2);
  expect(service.getAllDay(next)[0].repeat).toBeUndefined();
});

it("reserves even hidden times on unvisited dates and checks fresh rules before a save", async () => {
  const f = fixture();
  await f.service.syncDay(next);
  f.data.timedTaskFormat = "checkbox";
  f.files.set(path, template.replace("- [ ] Walk", "- 09:00 - 10:00 Walk"));
  for (const date of [next, "2028-02-29"]) {
    expect(await f.service.addActivity(date, { name: "Busy", start: 590, duration: 20 })).toBe(false);
    expect(f.service.getPlan(date)).toEqual([]);
  }
  expect(daily.confirm).not.toHaveBeenCalled();
  expect(f.process).not.toHaveBeenCalled();
});

it("clears stale projections on malformed rules and keeps ordinary tasks", async () => {
  const f = fixture();
  f.files.set(next, "- [ ] Other");
  await f.service.syncDay(next);
  expect(f.service.getAllDay(next)).toHaveLength(2);
  f.files.set(path, template.replace("daily", "invalid"));
  await f.service.syncAll();
  expect(f.service.getAllDay(next).map(a => a.name)).toEqual(["Other"]);
});

const dailyPattern = { frequency: "daily" as const, interval: 1, days: [], weekStart: "MO", count: 3 };
const meeting = { id: "", name: "[[Team]] #work", start: 540, duration: 30, plainBullet: true };

it("creates a series with one saved event and moves and resizes just the next occurrence", async () => {
  const f = fixture();
  f.files.set(path, "# Existing text\r\n");
  expect(await f.service.startSeries(start, meeting, dailyPattern, "- [x] Notes")).toBe(true);
  const [rule] = parseRepeatRules(f.files.get(path)!);
  expect(rule.saved.get(start)).toBe(start);
  expect(f.files.get(start)).toContain("- [x] Notes");
  expect(f.files.get(next)).toBe("# Destination\n");
  const third = "2027-01-02";
  f.files.set(third, "");
  await f.service.syncDays([next, third]);
  const [event] = f.service.getPlan(next);
  expect(event.children?.[0].checked).toBe(false);
  expect(await f.service.moveActivityToDay(next, event.id, third, 660, 45)).toBe(true);
  expect(f.service.getPlan(next)).toEqual([]);
  const moved = f.service.getPlan(third)[1];
  expect(moved).toMatchObject({ name: meeting.name, plainBullet: true, start: 660, duration: 45, repeat: { projected: false } });
  expect(await f.service.moveActivity(third, moved.id, 660, 60)).toBe(true);
  const again = f.restart();
  await again.syncDays([start, next, third, "2027-01-03"]);
  expect(again.getPlan(third).map(a => a.duration)).toEqual([30, 60]);
  expect(again.getPlan(next)).toHaveLength(0);
  expect(again.getPlan("2027-01-03")).toHaveLength(0);
  expect(f.files.get(third)).toContain("date=" + next);
  expect((await f.check()).issues).toEqual([]);
});

it("turns an existing task into the first saved occurrence in place", async () => {
  const f = fixture();
  f.files.set(path, "");
  f.files.set(start, "Keep\n- [x] Review ^ref\n  - [x] Notes\n");
  await f.service.syncDay(start);
  expect(await f.service.startSeries(start, f.service.getAllDay(start)[0], dailyPattern)).toBe(true);
  expect(f.service.getAllDay(start)).toHaveLength(1);
  expect(f.files.get(start)).toContain(" --> ^ref");
  expect(f.files.get(path)).not.toContain("^ref");
  await f.service.syncDay(next);
  const [planned] = f.service.getAllDay(next);
  expect(planned).toMatchObject({ done: false, children: [{ checked: false }] });
  expect(await f.service.markChildDone(next, planned.id, 1, true)).toBe(true);
  expect(f.files.get(next)).toContain("  - [x] Notes");
  expect(f.files.get(next)).not.toContain("^ref");
});

it("skips without a Daily Note, undoes once, and stops future previews while retaining saved history", async () => {
  const f = fixture();
  await f.save();
  f.files.delete(next);
  await f.service.syncDay(next);
  const [planned] = f.service.getAllDay(next);
  expect(await f.service.updateSchedule(planned, "skip")).toBe(true);
  expect(f.service.getAllDay(next)).toEqual([]);
  expect(await f.service.updateSchedule(planned, "undo")).toBe(true);
  expect(await f.service.updateSchedule(planned, "undo")).toBe(false);
  expect(f.service.getAllDay(next)).toHaveLength(1);
  expect(await f.service.updateSchedule(planned, "stop")).toBe(true);
  expect(f.service.getAllDay(next)).toEqual([]);
  expect(f.service.getAllDay(start)).toHaveLength(1);
  expect(daily.confirm).not.toHaveBeenCalled();
  expect(f.files.has(next)).toBe(false);
});

it("rejects a stale projected task even if the series still matches the original date", async () => {
  const f = fixture();
  await f.service.syncDay(next);
  const [planned] = f.service.getAllDay(next);
  f.files.set(path, template.replace("Walk", "Cycle"));
  expect(await f.service.saveActivityEdit(next, next, planned)).toBe(false);
  expect(await f.service.updateSchedule(planned, "skip")).toBe(false);
  expect(f.process).not.toHaveBeenCalled();
});

it("cancels creation for a new series and a projected completion without any writes", async () => {
  const f = fixture();
  f.files.delete(next);
  await f.service.syncDay(next);
  expect(await f.service.startSeries(next, meeting, dailyPattern)).toBe(false);
  expect(await f.service.markBlockDone(next, f.service.getAllDay(next)[0].id)).toBe(false);
  expect(daily.confirm).toHaveBeenCalledTimes(2);
  expect(f.process).not.toHaveBeenCalled();
  expect(f.files.get(path)).toBe(template);
});

it.each([1, 2, 3])("rolls back first occurrence creation on failure at write %i", async before => {
  const f = fixture();
  f.fault.before = before;
  const snapshot = new Map(f.files);
  expect(await f.service.startSeries(start, meeting, dailyPattern)).toBe(false);
  expect(f.files).toEqual(snapshot);
});
it.each([1, 2])("recovers interrupted creation only if the first entry exists at step %i", async after => {
  const f = fixture();
  f.fault.after = after;
  expect(await f.service.startSeries(start, meeting, dailyPattern)).toBe(false);
  const again = f.restart();
  await again.syncDay(next);
  expect(again.getPlan(next)).toHaveLength(0);
  expect(await again.startSeries(start, meeting, dailyPattern)).toBe(false);
  await again.recoverRepeat(yes);
  expect(again.getPlan(next)).toHaveLength(after === 1 ? 0 : 1);
  expect((await f.check()).issues).toEqual([]);
});

it("recognizes a verified first-save commit after a lost final acknowledgement", async () => {
  const f = fixture();
  f.fault.after = 3;
  expect(await f.service.startSeries(start, { ...task, id: "" }, dailyPattern)).toBe(true);
  expect(f.files.get(path)).not.toContain("pending:");
  expect((await f.check()).issues).toEqual([]);
});

it("saves a planned event without changing future titles, times or checklist state", async () => {
  const f = fixture();
  f.files.set(path, template.replace("- [ ] Walk", "- 09:00 - 09:30 Walk"));
  await f.service.syncDays([start, next]);
  const [event] = f.service.getPlan(start);
  expect(await f.service.saveActivityEdit(start, start, event)).toBe(true);
  const [saved] = f.service.getPlan(start);
  expect(saved.repeat?.projected).toBe(false);
  expect(await f.service.saveActivityEdit(start, start, { ...saved, name: "Changed", duration: 60 }, "- [x] Ready")).toBe(true);
  expect(f.service.getPlan(next)[0]).toMatchObject({ name: task.name, duration: 30, children: [{ checked: false }] });
  expect(f.service.getPlan(start)[0]).toMatchObject({ name: "Changed", duration: 60, children: [{ checked: true }] });
  expect(f.files.get(next)).toBe("# Destination\n");
});

it("serializes two simultaneous attempts to complete one planned task", async () => {
  const f = fixture();
  await f.service.syncDay(next);
  const [planned] = f.service.getAllDay(next);
  const finish = () => f.service.markBlockDone(next, planned.id);
  expect(await Promise.all([finish(), finish()])).toEqual([true, false]);
  expect(f.service.getAllDay(next)).toHaveLength(1);
  expect(f.service.getAllDay(next)[0].done).toBe(true);
  expect((await f.check()).issues).toEqual([]);
});
it("splits twice and keeps a moved exception and a skipped date on the original segment", async () => {
  const f = fixture();
  const third = "2027-01-02", fourth = "2027-01-03", fifth = "2027-01-04";
  f.files.set(path, template.replace("frequency: daily", "frequency: daily\r\nskipped: " + fourth));
  f.files.set(third, "");
  expect(await f.service.saveRepeatCopy({ id: "walk", date: third }, next, task)).toBe(true);
  const original = f.files.get(next);
  const snapshot = await f.service.seriesSnapshot();
  const rule = snapshot.rules[0];
  expect(await f.service.reviseSeries({ snapshot, rule, date: next }, next, { ...dailyPattern, count: 5 },
    { ...rule.template, name: "Revised" }, "- [ ] New checklist")).toBe(true);
  const second = await f.service.seriesSnapshot();
  expect(await f.service.reviseSeries({ snapshot: second, rule: second.rules[1], date: third }, third,
    { ...dailyPattern, count: 4 }, { ...rule.template, name: "Latest" })).toBe(true);
  const again = f.restart();
  await again.syncDays([start, next, third, fourth, fifth]);
  expect(again.getAllDay(start)[0].name).toBe(task.name);
  expect(again.getAllDay(next).map(a => a.name)).toEqual([task.name, "Revised"]);
  expect(again.getAllDay(third)).toEqual([]);
  expect(again.getAllDay(fourth)).toEqual([]);
  expect(again.getAllDay(fifth)[0].name).toBe("Latest");
  expect(f.files.get(next)).toBe(original);
  expect(f.files.get(path)).toContain("Keep me\r\n");
  expect(f.files.get(path)!.replaceAll("\r\n", "")).not.toContain("\n");
  const latest = await again.seriesSnapshot();
  expect(await again.manageDate({ snapshot: latest, rule: latest.rules[0], date: fourth }, "undo")).toBe(true);
  expect(again.getAllDay(fourth)[0].name).toBe("Latest");
  expect(f.files.has(fourth)).toBe(false);
  expect(await again.deleteActivity(next, again.getAllDay(next)[0].id)).toBe(true);
  expect(again.getAllDay(third)).toEqual([]);
  expect((await f.check()).issues).toEqual([]);
  expect(daily.confirm).not.toHaveBeenCalled();
});

it("refuses a stale series editor and leaves changed Markdown untouched", async () => {
  const f = fixture();
  const snapshot = await f.service.seriesSnapshot();
  const rule = snapshot.rules[0];
  const edit = { snapshot, rule, date: next };
  f.files.set(path, template + "Sync edit");
  expect(await f.service.reviseSeries(edit, next, dailyPattern, rule.template)).toBe(false);
  expect(await f.service.manageDate(edit, "skip")).toBe(false);
  expect(f.files.get(path)).toBe(template + "Sync edit");
});

it("keeps saved copies when moving the schedule to a new weekday", async () => {
  const f = fixture();
  await f.save();
  const snapshot = await f.service.seriesSnapshot();
  const rule = snapshot.rules[0];
  const edit = { snapshot, rule, date: start };
  expect(await f.service.reviseSeries(edit, next, { ...dailyPattern, frequency: "weekly", days: ["FR"] },
    { ...rule.template, name: "Friday" })).toBe(true);
  await f.service.syncDays([start, next, "2027-01-02"]);
  expect(f.service.getAllDay(start)[0].repeat?.projected).toBe(false);
  expect(f.service.getAllDay(next)[0].name).toBe("Friday");
  expect(f.service.getAllDay("2027-01-02")).toEqual([]);
  expect(await f.service.markBlockDone(start, f.service.getAllDay(start)[0].id)).toBe(true);
  expect((await f.check()).issues).toEqual([]);
});

it("guards skip, restore and stop dates through the manager without creating notes", async () => {
  const f = fixture();
  f.files.delete(next);
  const read = async () => {
    const snapshot = await f.service.seriesSnapshot();
    return { snapshot, rule: snapshot.rules[0], date: next };
  };
  await f.service.syncDay(next);
  expect(await f.service.manageDate(await read(), "skip")).toBe(true);
  expect(f.service.getAllDay(next)).toEqual([]);
  expect(await f.service.manageDate(await read(), "undo")).toBe(true);
  expect(f.service.getAllDay(next)).toHaveLength(1);
  expect(await f.service.manageDate(await read(), "stop")).toBe(true);
  expect(f.service.getAllDay(next)).toEqual([]);
  expect(daily.confirm).not.toHaveBeenCalled();
  expect(f.files.has(next)).toBe(false);
});

it("appends the weekly team meeting block without saving the first occurrence", async () => {
  const f = fixture();
  const link = { id: "team-meeting", date: "2026-12-14" };
  const pattern = { frequency: "weekly" as const, weekStart: "MO", interval: 1, days: ["MO", "WE", "FR"] };
  const add = async () => f.service.appendRepeatRule(await f.service.seriesSnapshot(), link, pattern,
    { name: "Team meeting", plainBullet: true, start: 540, duration: 30 }, "- Review agenda");
  expect(await add()).toBe(true);
  const expected = ["```tasktime-repeat", "id: team-meeting", "start: 2026-12-14", "frequency: weekly", "interval: 1",
    "week-start: MO", "days: MO,WE,FR", "", "- 09:00 - 09:30 Team meeting", "  - Review agenda", "```", ""].join("\r\n");
  expect(f.files.get(path)).toBe(template + "\r\n" + expected);
  expect(await add()).toBe(false);
  expect(f.files.get(path)).toBe(template + "\r\n" + expected);
  expect(daily.lookup).not.toHaveBeenCalled();
  expect(daily.confirm).not.toHaveBeenCalled();
  expect(daily.create).not.toHaveBeenCalled();
  await f.service.syncDays([link.date, "2026-12-15", "2026-12-16"]);
  expect(f.service.getPlan(link.date)[0].repeat?.projected).toBe(true);
  expect(f.service.getPlan("2026-12-15")).toEqual([]);
  expect(f.service.getPlan("2026-12-16")[0].name).toBe("Team meeting");
});

it("appends to the latest rules note and rejects a duplicate from the same dialog", async () => {
  const f = fixture();
  const snapshot = await f.service.seriesSnapshot();
  const add = () => f.service.appendRepeatRule(snapshot, { id: "new", date: start }, dailyPattern, task, "");
  f.fault.concurrent = 1;
  expect(await add()).toBe(true);
  const saved = f.files.get(path)!;
  expect(saved.startsWith(template + "External change\n")).toBe(true);
  expect(parseRepeatRules(saved).map(rule => rule.id)).toEqual(["walk", "new"]);
  expect(await add()).toBe(false);
  expect(f.files.get(path)).toBe(saved);
});

it("never redirects an open Create rule dialog to a different rules note", async () => {
  const f = fixture();
  const snapshot = await f.service.seriesSnapshot();
  const before = new Map(f.files);
  f.data.repeatNotePath = next;
  expect(await f.service.appendRepeatRule(snapshot, { id: "new", date: start }, dailyPattern, task, "")).toBe(false);
  expect(f.files).toEqual(before);
});

it("protects the rules note against unclosed Markdown fences", async () => {
  const f = fixture();
  const old = await f.service.seriesSnapshot();
  const changed = template + "\n```markdown\n";
  f.files.set(path, changed);
  for (const snapshot of [old, await f.service.seriesSnapshot()]) {
    expect(await f.service.appendRepeatRule(snapshot, { id: "new", date: start }, dailyPattern, task, "")).toBe(false);
    expect(f.files.get(path)).toBe(changed);
  }
});
