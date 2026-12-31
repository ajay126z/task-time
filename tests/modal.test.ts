import { expect, it, vi } from "vitest";
vi.mock("obsidian", () => ({ Scope: class { register() {} }, Modal: class { constructor(public app: unknown) {} close() {} }, Notice: vi.fn() }));
vi.mock("../src/ui/confirm-action", () => ({ confirmAction: vi.fn() }));
import { confirmAction } from "../src/ui/confirm-action";
import { ActivityModal } from "../src/ui/modal";
import { configuration } from "../src/core/config";
interface Form { selectedDate: string; name: string; allDay: boolean; start: string; duration: string; save(): Promise<void> }
it("creates all-day or timed tasks from the same list form, retaining the form after a rejected save", async () => {
  const plugin = { data: configuration(null), getPlan: () => [], addActivity: vi.fn(async () => true) };
  const modal = new ActivityModal({} as never, plugin as never, "2026-12-09", undefined, { start: 540, duration: 30, allDay: true });
  const form = modal as unknown as Form;
  const close = vi.spyOn(modal, "close");
  form.name = "New task";
  await form.save();
  expect(plugin.addActivity).toHaveBeenLastCalledWith("2026-12-09", { name: "New task", allDay: true, start: 0, duration: 0 });
  expect(close).toHaveBeenCalledOnce();
  close.mockClear(); plugin.addActivity.mockResolvedValue(false);
  form.allDay = false; form.start = "10:30"; form.duration = "45";
  await form.save();
  expect(plugin.addActivity).toHaveBeenLastCalledWith("2026-12-09", { name: "New task", allDay: false, start: 630, duration: 45 });
  expect(close).not.toHaveBeenCalled(); expect(form.name).toBe("New task");
});

it("allows dates outside the displayed week and rejects invalid all-day dates", async () => {
  const plugin = { data: configuration(null), getPlan: () => [], addActivity: vi.fn(async () => true) };
  const modal = new ActivityModal({} as never, plugin as never, "2026-12-09", undefined, { start: 540, duration: 30, allDay: true });
  const form = modal as unknown as Form; form.name = "Future"; form.selectedDate = "2027-01-20";
  await form.save(); expect(plugin.addActivity).toHaveBeenCalledWith("2027-01-20", expect.objectContaining({ allDay: true }));
  plugin.addActivity.mockClear(); form.selectedDate = "invalid"; await form.save();
  expect(plugin.addActivity).not.toHaveBeenCalled();
});

it("notifies the calendar when the dialog closes", () => {
  const closed = vi.fn();
  const modal = new ActivityModal({} as never, { data: configuration(null) } as never, "2026-12-09", undefined, undefined, undefined, closed);
  Object.assign(modal, { contentEl: { empty: vi.fn() } });
  modal.onClose(); expect(closed).toHaveBeenCalledOnce();
});

it("saves weekly drafts only to the weekly note and keeps a canceled creation editable", async () => {
  const plugin = { data: configuration(null), addWeeklyTask: vi.fn(async () => false), addActivity: vi.fn() };
  const modal = new ActivityModal({} as never, plugin as never, "2026-12-07", undefined, { start: 0, duration: 0, allDay: true }, undefined, undefined, true);
  const form = modal as unknown as Form; form.name = "Plan [[Project]]";
  const close = vi.spyOn(modal, "close");
  await form.save(); expect(close).not.toHaveBeenCalled();
  expect(form.name).toBe("Plan [[Project]]");
  plugin.addWeeklyTask.mockResolvedValue(true); await form.save();
  expect(plugin.addWeeklyTask).toHaveBeenLastCalledWith("2026-12-07", "Plan [[Project]]");
  expect(plugin.addActivity).not.toHaveBeenCalled(); expect(close).toHaveBeenCalledOnce();
});
it("edits a weekly task without creating a duplicate and confirms weekly deletion", async () => {
  const plugin = { data: configuration(null), saveWeeklyTask: vi.fn(async () => true), deleteWeeklyTask: vi.fn(async () => true), addWeeklyTask: vi.fn() };
  const task = { id: "weekly", name: "Old", start: 0, duration: 0, allDay: true };
  const modal = new ActivityModal({} as never, plugin as never, "2026-12-07", task, undefined, undefined, undefined, true);
  const form = modal as unknown as Form & { remove(): Promise<void> }; form.name = "Updated [[Project]]";
  await form.save();
  expect(plugin.saveWeeklyTask).toHaveBeenCalledWith("2026-12-07", expect.objectContaining({ id: "weekly", name: "Updated [[Project]]" }));
  expect(plugin.addWeeklyTask).not.toHaveBeenCalled();
  const confirm = vi.mocked(confirmAction); confirm.mockResolvedValue(false);
  try {
    await form.remove(); expect(plugin.deleteWeeklyTask).not.toHaveBeenCalled();
    confirm.mockResolvedValue(true); await form.remove();
    expect(confirm).toHaveBeenCalledWith(expect.anything(), "Delete task?", "Delete this task and its nested items from its weekly note?");
    expect(plugin.deleteWeeklyTask).toHaveBeenCalledWith("2026-12-07", "weekly");
  } finally { vi.unstubAllGlobals(); }
});

it.each([false, true])("edits nested Markdown in the %s weekly dialog and retains it after a failed save", async weekly => {
  const save = vi.fn(async (..._args: unknown[]) => false);
  const plugin = { data: configuration(null), saveActivityEdit: save, saveWeeklyTask: save };
  const task = { id: "t", name: "Parent", start: 0, duration: 0, allDay: true, raw: ["- [ ] Parent", "  - [ ] Child", "    - Detail"] };
  const modal = new ActivityModal({} as never, plugin as never, "2026-12-07", task, undefined, undefined, undefined, weekly);
  const form = modal as unknown as Form & { nested: string };
  expect(form.nested).toBe("- [ ] Child\n  - Detail");
  form.nested = "- [x] Changed\n- Bullet"; await form.save();
  expect(save.mock.calls[0].at(-1)).toBe(form.nested);
  expect(form.nested).toBe("- [x] Changed\n- Bullet");
});

it("applies the Mixed default to fresh entries and preserves explicit types", async () => {
  const { duplicatePreset } = await import("../src/domain/duplicate");
  const data = configuration({ defaultEntryType: "event" });
  const plugin = { data, getPlan: () => [], addActivity: vi.fn(async () => true) };
  const task = { id: "1", start: 540, duration: 30, name: "Plan" };
  const draft = (existing?: typeof task, preset?: typeof task | ReturnType<typeof duplicatePreset>) =>
    new ActivityModal({} as never, plugin as never, "2026-12-09", existing, preset) as unknown as Form & { event: boolean };
  const form = draft(undefined, task);
  expect(form.event).toBe(true);
  await form.save();
  expect(plugin.addActivity).toHaveBeenCalledWith("2026-12-09", expect.objectContaining({ plainBullet: true }));
  expect(draft(task).event).toBe(false);
  expect(draft(undefined, duplicatePreset(task, 600)).event).toBe(false);
  data.timedTaskFormat = "checkbox";
  expect(draft().event).toBe(false);
  data.defaultEntryType = "task";
  data.timedTaskFormat = "bullet";
  expect(draft().event).toBe(true);
});

it("uses the mixed dialog's event choice only for timed entries", async () => {
  const plugin = { data: configuration({ timedTaskFormat: "mixed" }), getPlan: () => [], addActivity: vi.fn(async () => false) };
  const form = new ActivityModal({} as never, plugin as never, "2026-12-09") as unknown as Form & { event: boolean };
  form.name = "Meeting";
  expect(form.event).toBe(false);
  form.event = true;
  await form.save();
  expect(plugin.addActivity).toHaveBeenLastCalledWith("2026-12-09", expect.objectContaining({ plainBullet: true, allDay: false }));
  form.allDay = true;
  await form.save();
  expect(plugin.addActivity).toHaveBeenLastCalledWith("2026-12-09", { name: "Meeting", start: 0, duration: 0, allDay: true });
});

it("saves a duplicate event as an independent draft including unchanged nested rows", async () => {
  const addActivity = vi.fn(async () => true);
  const plugin = { data: configuration(null), getPlan: () => [], addActivity };
  const form = new ActivityModal({} as never, plugin as never, "2026-12-09", undefined, {
    name: "Meet [[Team]] #work", start: 605, duration: 25, plainBullet: true, nested: "- Review\n  - [ ] Read",
  }) as unknown as Form;
  await form.save();
  expect(addActivity).toHaveBeenCalledWith("2026-12-09", {
    name: "Meet [[Team]] #work", start: 605, duration: 25, allDay: false, plainBullet: true,
  }, "- Review\n  - [ ] Read");
});

it("keeps fenced examples intact and avoids ambiguous untimed duplicate names", async () => {
  const { duplicatePreset } = await import("../src/domain/duplicate");
  const a = { name: "Review", start: 0, duration: 0, allDay: true, id: "task",
    raw: ["- [ ] Review", "  - [x] Read", "  ```md", "  - [x] Example ^abc", "  ```"] };
  expect(duplicatePreset(a, 540, [{ ...a, name: "Review (copy)" }])).toMatchObject({
    name: "Review (copy 2)", nested: "- [ ] Read\n```md\n- [x] Example ^abc\n```",
  });
});
