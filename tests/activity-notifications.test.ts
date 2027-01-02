import { afterEach, expect, it, vi } from "vitest";
import { ActivityNotifications, notificationLabel, type ScheduledEntry } from "../src/application/activity-notifications";
import { configuration } from "../src/core/config";
import { readAllEntries } from "../src/notes/note-store";

const settings = configuration({ notifyAtStart: true, notifyAtEnd: true, clockFormat: "24h" });
const note = "## TaskTime\n- [ ] 23:30 - 00:10 Night\n- 23:30 - 24:00 Event\n- [x] 23:30 - 23:50 Done\n- [ ] Inbox\n";
const entries: ScheduledEntry[] = readAllEntries(note, "TaskTime", "notifications").map(task => ({ day: "2026-12-31", task, file: null }));
const start = new Date(2026, 11, 31, 23, 30);

it("reads overnight entries only for alerts and observes midnight and type filters", () => {
  expect(readAllEntries(note, "TaskTime")).toHaveLength(3);
  expect(entries.map(entry => notificationLabel(entry, start, settings))).toEqual([
    "Starting · Night · 23:30 – 00:10", "Starting · Event · 23:30 – 00:00", undefined, undefined,
  ]);
  expect(notificationLabel(entries[0], new Date(2027, 0, 1, 0, 10), settings)).toContain("Ending");
  expect(notificationLabel(entries[1], new Date(2027, 0, 1), settings)).toContain("Ending");
  expect(notificationLabel(entries[0], start, { ...settings, notificationType: "events" })).toBeUndefined();
  expect(notificationLabel(entries[1], start, { ...settings, notificationType: "tasks" })).toBeUndefined();
  expect(notificationLabel(entries[0], start, configuration(null))).toBeUndefined();
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

function fixture() {
  vi.useFakeTimers();
  vi.stubGlobal("window", globalThis);
  vi.setSystemTime(start.getTime() - 500);
  let stamp: number | undefined;
  const storage = { loadLocalStorage: () => stamp, saveLocalStorage: (_: string, value: number) => { stamp = value; } };
  const show = vi.fn(), read = vi.fn(async (_days: string[]) => entries);
  const scheduler = new ActivityNotifications(storage, () => settings, read, show);
  return { scheduler, read, show };
}
it("fires simultaneous boundaries once across reconfiguration and reload, skips startup and cleans up", async () => {
  const { scheduler, read, show } = fixture();
  scheduler.configure();
  scheduler.configure();
  expect(read).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(500);
  expect(read).toHaveBeenCalledWith(["2026-12-31", "2026-12-30"]);
  expect(show).toHaveBeenCalledTimes(2);
  scheduler.stop();
  vi.setSystemTime(start.getTime() - 500);
  scheduler.configure();
  await vi.advanceTimersByTimeAsync(500);
  expect(show).toHaveBeenCalledTimes(2);
  scheduler.stop();
  expect(vi.getTimerCount()).toBe(0);
});
it("does not replay a delayed wakeup or a read that completed after unload", async () => {
  const { scheduler, read, show } = fixture();
  scheduler.configure();
  vi.setSystemTime(start.getTime() + 10000);
  await vi.advanceTimersByTimeAsync(500);
  expect(read).not.toHaveBeenCalled();
  scheduler.stop();
  vi.setSystemTime(start.getTime() - 500);
  read.mockImplementationOnce(async () => { scheduler.stop(); return entries; });
  scheduler.configure();
  await vi.advanceTimersByTimeAsync(500);
  expect(show).not.toHaveBeenCalled();
});
