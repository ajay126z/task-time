import { expect, it } from "vitest";
import { configuration } from "../src/core/config";
import { nextActivity, scheduledStop, timerDeadline, recordedMinutes, restoreRecording, startRecording, stopwatch, timerTarget } from "../src/domain/activity-timer";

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
