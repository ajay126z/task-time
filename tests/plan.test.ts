import { describe, expect, it } from "vitest";
import {
  applyDrag, findOverlap, nextFreeSpan, freeGapAt, selectedSpan, freeSlotAt, moveTarget, nearestFreeStart, neighbours,
  type Span,
} from "../src/domain/plan";
import type { Activity } from "../src/core/types";

const act = (id: string, start: number, duration: number, name = id): Activity => ({
  id, name, start, duration,
});

it("limits a drag to its starting gap and preserves a click near the next booking", () => {
  const plan = [act("a", 480, 32), act("b", 725, 50)];
  const gap = freeGapAt(plan, 710)!;
  expect(freeSlotAt(plan, 710)).toEqual({ start: 710, duration: 15 });
  expect(selectedSpan(gap, 710, 590)).toEqual({ start: 590, duration: 120 });
  expect(selectedSpan(gap, 710, 910)).toEqual({ start: 710, duration: 15 });
  expect(selectedSpan(gap, 710, 100)).toEqual({ start: 512, duration: 198 });
  expect(freeGapAt(plan, 725)).toBeNull();
  expect(selectedSpan(freeGapAt([], 1410)!, 1410, 1500)).toEqual({ start: 1410, duration: 30 });
});

describe("findOverlap", () => {
  const plan = [act("a", 540, 60), act("b", 660, 30)];

  it("detects an overlapping span", () => {
    expect(findOverlap(plan, 570, 30)?.id).toBe("a");
    expect(findOverlap(plan, 650, 20)?.id).toBe("b");
  });

  it("ignores the activity being edited and touching spans", () => {
    expect(findOverlap(plan, 540, 60, "a")).toBeUndefined();
    expect(findOverlap(plan, 600, 60)).toBeUndefined(); // ends when b starts
    expect(findOverlap(plan, 480, 60)).toBeUndefined();
  });
});

describe("freeSlotAt", () => {
  const plan = [act("a", 540, 60), act("b", 660, 30)];

  it("returns a free span that never overlaps", () => {
    expect(freeSlotAt(plan, 610)).toEqual({ start: 610, duration: 30 });
    expect(freeSlotAt(plan, 1500)).toBeNull();
  });

  it("keeps the new block before midnight", () => {
    expect(freeSlotAt([], 1430)).toEqual({ start: 1430, duration: 10 });
  });
});

describe("moveTarget", () => {
  const plan = [act("a", 600, 30), act("b", 660, 30)];

  it("lets a block pass over another one", () => {
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, -120)).toBe(540);
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, -90)).toBe(570);
  });

  it("waits at the near edge while the pointer is over the obstacle", () => {
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, -50)).toBe(630);
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, -31)).toBe(630);
  });

  it("clamps to the day and follows free space to the right", () => {
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, 2000)).toBe(1410);
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, -2000)).toBe(0);
    expect(moveTarget(plan, "b", { start: 660, duration: 30 }, 60)).toBe(720);
  });
});

describe("nearestFreeStart", () => {
  it("snaps the wanted start and clamps it before midnight", () => {
    expect(nearestFreeStart([], 607, 60)).toBe(610);
    expect(nearestFreeStart([], 1430, 60)).toBe(1380);
  });

  it("ignores the block being dragged", () => {
    const plan = [act("a", 600, 60)];
    expect(nearestFreeStart(plan, 620, 60, "a")).toBe(620);
    expect(nearestFreeStart(plan, 620, 60)).toBe(660);
  });

  it("picks the nearest free edge around an obstacle", () => {
    const plan = [act("a", 600, 60)];
    expect(nearestFreeStart(plan, 540, 60)).toBe(540);
    expect(nearestFreeStart(plan, 620, 60)).toBe(660);
    expect(nearestFreeStart(plan, 120, 60)).toBe(120);
  });

  it("returns null when the day is full or the duration is too small", () => {
    expect(nearestFreeStart([act("a", 0, 1440)], 600, 60)).toBeNull();
    expect(nearestFreeStart([], 600, 5)).toBeNull();
  });
});

describe("resize", () => {
  const plan = [act("a", 600, 30), act("b", 660, 30)];
  const spanB: Span = { start: 660, duration: 30 };

  it("still clamps to the immediate neighbours", () => {
    expect(applyDrag("right", { start: 600, duration: 30 }, 120, neighbours(plan, "a")))
      .toEqual({ start: 600, duration: 60 });
    expect(applyDrag("left", spanB, -120, neighbours(plan, "b")))
      .toEqual({ start: 630, duration: 60 });
  });
});

it("finds the next usable gap across overlapping bookings, completed entries and midnight", () => {
  expect(nextFreeSpan([], 1340)).toEqual({ start: 1340, duration: 100 });
  expect(nextFreeSpan([], 1430)).toEqual({ start: 1430, duration: 10 });
  expect(nextFreeSpan([], 1431)).toBeUndefined();
  expect(nextFreeSpan([act("later", 855, 20)], 845)).toEqual({ start: 845, duration: 10 });
  expect(nextFreeSpan([act("later", 854, 20)], 845)).toEqual({ start: 874, duration: 566 });
  expect(nextFreeSpan([{ ...act("done", 930, 20), done: true }, act("busy", 840, 60),
    act("overlap", 850, 62), { ...act("untimed", 0, 1440), allDay: true }], 880))
    .toEqual({ start: 912, duration: 18 });
});
