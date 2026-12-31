import { expect, it } from "vitest";
import type { Activity } from "../src/core/types";
import { activeAt, currentFocusTask, countdown, focusProgress, focusSchedule, focusTransition } from "../src/domain/focus";

function task(start: number, extra: Partial<Activity> = {}): Activity {
  return { id: String(start), name: "Plan", start, duration: 30, ...extra };
}

it("offers Focus only on today's active timed entries", () => {
  const now = new Date(2026, 11, 31, 9, 15);
  const active = (entry: Activity) => currentFocusTask("2026-12-31", entry, now);
  expect(active(task(540))).toBe(true);
  expect(active(task(540, { plainBullet: true }))).toBe(true);
  expect(active(task(540, { done: true }))).toBe(false);
  expect(active(task(540, { allDay: true }))).toBe(false);
  expect(active(task(525))).toBe(false);
  expect(active(task(556))).toBe(false);
  expect(currentFocusTask("2027-01-01", task(540), now)).toBe(false);
});

it("changes activities at exact schedule boundaries", () => {
  const a = task(540), b = task(570, { plainBullet: true });
  const plan = [b, a];
  expect(focusSchedule(plan, [], 539)).toEqual({ current: undefined, next: a, tomorrow: false });
  expect(focusSchedule(plan, [], 540)).toEqual({ current: a, next: b, tomorrow: false });
  expect(focusSchedule(plan, [], 569).current).toBe(a);
  expect(focusSchedule(plan, [], 570)).toEqual({ current: b, next: undefined, tomorrow: false });
  expect(focusSchedule(plan, [], 600).current).toBeUndefined();
  expect(plan).toEqual([b, a]);
});

it("skips completed tasks and untimed entries, showing tomorrow after the final activity", () => {
  const plan = [task(0, { allDay: true, duration: 1440 }), task(540, { done: true }), task(600, { done: true })];
  const event = task(0, { plainBullet: true });
  expect(focusSchedule(plan, [task(720), event], 541)).toEqual({ current: undefined, next: event, tomorrow: true });
  expect(focusSchedule([task(1410)], [event], 1439).next).toBe(event);
  expect(focusSchedule([event], [], 0).current).toBe(event);
  expect(focusSchedule([], plan, 0).next).toBeUndefined();
});

it("respects an explicit active overlap and falls back once it ends", () => {
  const early = task(540), late = task(560), next = task(620);
  const plan = [early, late, next];
  expect(focusSchedule(plan, [], 560).current).toBe(late);
  expect(focusSchedule(plan, [], 560, early.id).current).toBe(early);
  expect(focusSchedule(plan, [], 570, early.id).current).toBe(late);
  expect(focusSchedule(plan, [], 560, next.id).current).toBe(late);
  expect(activeAt(task(540, { done: true }), 555)).toBe(false);
});

it.each([[86400, "24:00:00"], [3600, "01:00:00"], [3599, "59:59"], [5, "00:05"], [-1, "00:00"]] as const)(
  "formats %i seconds of local schedule time", (seconds, expected) => {
    expect(countdown(seconds)).toBe(expected);
  });

it("measures actual elapsed seconds within an activity, including midnight", () => {
  const last = task(1410);
  expect(focusProgress(last, 0)).toEqual({ remaining: 1800, percent: 0 });
  expect(focusProgress(last, 1425 * 60)).toEqual({ remaining: 900, percent: 50 });
  expect(focusProgress(last, 86400)).toEqual({ remaining: 0, percent: 100 });
});
it("distinguishes gaps, adjacent events and overlaps through tomorrow", () => {
  expect(focusTransition(task(540), task(560), false)).toBe(-10);
  expect(focusTransition(task(540), task(570), false)).toBe(0);
  expect(focusTransition(task(1410), task(0), true)).toBe(0);
  expect(focusTransition(task(1380), task(30), true)).toBe(60);
});
