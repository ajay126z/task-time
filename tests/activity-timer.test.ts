import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { currentFreeSlot, timerStartError, nextActivity, scheduledStop, timerDeadline, recordedMinutes, restoreRecording, startRecording, stopwatch, timerTarget } from "../src/domain/activity-timer";

const data = configuration({ timedTaskFormat: "mixed" });
const morning = new Date(2026, 11, 30, 8, 0, 23);
const task = { id: "local", name: "Shower #task/personal", start: 480, duration: 10, plainBullet: true };
const r = startRecording(data, morning, task.name, true, 180, task);

it("defaults to an optional three-hour stopwatch and validates customized limits", () => {
  expect(data).toMatchObject({ activityTimerEnabled: false, activityTimerMinutes: 180, activityTimerAwake: false });
  for (const bad of [0, 9, 10.5, 1441, "60"]) expect(configuration({ activityTimerMinutes: bad }).activityTimerMinutes).toBe(180);
  expect(configuration({ activityTimerMinutes: 45 }).activityTimerMinutes).toBe(45);
});

it("uses elapsed timestamps, caps unattended recordings and restores stopped reviews", () => {
  const early = { ...r, stopped: r.started + 1200000 };
  expect(stopwatch(r, r.started + 93000)).toBe("00:01:33");
  expect(stopwatch(r, r.deadline + 9000000)).toBe("03:00:00");
  expect(stopwatch(early, r.deadline)).toBe("00:20:00");
  expect(recordedMinutes(early)).toBe(20);
  expect(restoreRecording(JSON.parse(JSON.stringify(early)))).toEqual(early);
  expect(restoreRecording({ ...r, stopped: r.deadline + 1 })).toBeUndefined();
  expect(restoreRecording({ ...r, name: "a\nb" })).toBeUndefined();
});

it("stops at local midnight even across a year boundary", () => {
  const late = startRecording(data, new Date(2026, 11, 31, 23, 35), "Reading", false, 180);
  expect(late.deadline).toBe(new Date(2027, 0, 1).getTime());
  expect(recordedMinutes(late)).toBe(25);
});

it("only resizes one matching entry on the original source and refuses collisions", () => {
  const live = { ...task, id: "new line" };
  expect(timerTarget(r, data, [live], 480, 20)).toBe(live);
  expect(timerTarget({ ...r, scheduled: undefined }, data, [], 480, 20)).toBeUndefined();
  expect(() => timerTarget(r, data, [], 480, 20)).toThrow("changed");
  expect(() => timerTarget(r, data, [task, live], 480, 20)).toThrow("ambiguous");
  expect(() => timerTarget(r, { ...data, noteHeading: "Other" }, [task], 480, 20)).toThrow("Restore");
  const next = { ...task, name: "Breakfast", start: 490, id: "next" };
  expect(() => timerTarget(r, data, [task, next], 480, 20)).toThrow("Breakfast");
  expect(() => timerTarget(r, data, [task], 480, 9)).toThrow("10 minutes");
});

it("defaults to stopping at the first later timed entry and skips the tracked estimate", () => {
  const future = { ...task, start: 490 };
  const session = startRecording(data, morning, task.name, true, 180, future);
  const meeting = { ...task, id: "meeting", start: 510, name: "Meeting" };
  const plan = [{ ...meeting, start: 600 }, future, { ...meeting, start: 485, allDay: true }, meeting, task];
  expect(session.stopNext).toBe(true);
  expect(nextActivity(session, plan)?.task).toBe(meeting);
  expect(scheduledStop(session, plan)).toBe(new Date(2026, 11, 30, 8, 30).getTime());
  expect(scheduledStop({ ...session, stopNext: false }, plan)).toBeUndefined();
  expect(scheduledStop(session, [future])).toBeUndefined();
  expect(scheduledStop({ ...session, deadline: nextActivity(session, plan)!.at }, plan)).toBeUndefined();
});

it("measures changes from the original start and keeps the user's defaults", () => {
  expect(timerDeadline(r.started, 25)).toBe(r.started + 25 * 60000);
  expect(data.activityTimerMinutes).toBe(180);
  const saved = { ...r, stopNext: false, limit: 25, deadline: timerDeadline(r.started, 25) };
  expect(restoreRecording(saved)).toEqual(saved);
  expect(restoreRecording({ ...saved, stopNext: "true" })).toBeUndefined();
  expect(restoreRecording({ ...saved, limit: 0 })).toBeUndefined();
  expect(configuration({ activityTimerStopNext: false }).activityTimerStopNext).toBe(false);
});

it("offers a contextual timer only during today's free segment, including its start but excluding its end", () => {
  const slot = { day: "2026-12-30", start: 480, duration: 20 };
  const at = (minute: number) => new Date(2026, 11, 30, 8, minute);
  expect(currentFreeSlot(slot, [], at(-1))).toBe(false);
  expect(currentFreeSlot(slot, [], at(0))).toBe(true);
  expect(currentFreeSlot(slot, [task], at(9))).toBe(false);
  expect(currentFreeSlot(slot, [task], at(10))).toBe(true);
  expect(currentFreeSlot(slot, [{ ...task, allDay: true }], at(0))).toBe(true);
  expect(currentFreeSlot(slot, [{ ...task, done: true }], at(0))).toBe(false);
  expect(currentFreeSlot(slot, [], at(19))).toBe(true);
  expect(currentFreeSlot(slot, [], at(20))).toBe(false);
  expect(currentFreeSlot(slot, undefined, at(10))).toBe(false);
  for (const day of ["2026-12-29", "2026-12-31"]) expect(currentFreeSlot({ ...slot, day }, [], at(10))).toBe(false);
});

it.each([true, false])("counts from the scheduled or adjusted start without losing the original event=%s", event => {
  const now = new Date(2026, 11, 30, 8, 20, 37);
  const entry = { ...task, duration: 60, plainBullet: event };
  for (const minute of [undefined, 485, 470]) {
    const session = startRecording(data, now, entry.name, event, 180, entry, minute);
    const start = minute ?? entry.start;
    expect(session.scheduled).toEqual({ start: 480, duration: 60 });
    expect(session.start).toBe(start);
    expect(session.deadline).toBe(new Date(2026, 11, 30, 0, start + 180).getTime());
    expect(stopwatch(session, now.getTime())).toBe("00:" + (500 - start) + ":37");
    expect(timerStartError(session, [entry], now)).toBeUndefined();
    const length = recordedMinutes({ ...session, stopped: now.getTime() });
    expect(length).toBe(500 - start);
    expect(timerTarget(session, data, [entry], start, length)).toBe(entry);
  }
  expect(startRecording(data, now, "Quick", event, 180).started).toBe(now.getTime());
});

it("rejects future, conflicting and already expired starts", () => {
  const now = new Date(2026, 11, 30, 8, 20);
  const entry = { ...task, duration: 60 };
  const session = (minute: number, limit = 180) => startRecording(data, now, entry.name, true, limit, entry, minute);
  const plan = [entry, { ...task, id: "old", name: "Breakfast", start: 470 }];
  expect(timerStartError(session(501), plan, now)).toContain("before now");
  expect(timerStartError(session(NaN), plan, now)).toContain("before now");
  expect(timerStartError(session(479), plan, now)).toContain("Breakfast");
  expect(timerStartError(session(480, 20), plan, now)).toContain("maximum duration");
  expect(timerStartError(session(480, 21), plan, now)).toBeUndefined();
});
