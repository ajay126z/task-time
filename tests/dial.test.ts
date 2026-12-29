import { describe, expect, it } from "vitest";
import { dialMinute, edgeMode, trackPointer, unwrapMinutes, visibleEdgeMode } from "../src/ui/calendar/dial";
import { applyDrag, moveTarget, neighbours } from "../src/domain/plan";
import type { Activity } from "../src/core/types";

const act = (id: string, start: number, duration: number): Activity => ({
  id, name: id, start, duration,
});

describe("dialMinute", () => {
  it("maps the compass points of the ring to minutes", () => {
    expect(dialMinute(140, 10)).toBeCloseTo(0, 5); // top
    expect(dialMinute(270, 140)).toBeCloseTo(180, 5); // right
    expect(dialMinute(140, 270)).toBeCloseTo(360, 5); // bottom
    expect(dialMinute(10, 140)).toBeCloseTo(540, 5); // left
  });
});

describe("unwrapMinutes", () => {
  it("takes the short way around the top of the dial", () => {
    expect(unwrapMinutes(710, 10)).toBe(20);
    expect(unwrapMinutes(10, 710)).toBe(-20);
    expect(unwrapMinutes(100, 160)).toBe(60);
    expect(unwrapMinutes(160, 100)).toBe(-60);
  });
});

describe("trackPointer", () => {
  it("keeps advancing across noon and back", () => {
    let track = { abs: 660, local: 660 }; // 11:00 AM
    track = trackPointer(track, 710); // 11:50
    expect(track.abs).toBe(710);
    track = trackPointer(track, 10); // 12:10 PM, across the top
    expect(track.abs).toBe(730);
    track = trackPointer(track, 100); // 1:40 PM
    expect(track.abs).toBe(820);
    track = trackPointer(track, 710); // back to 11:50 AM
    expect(track.abs).toBe(710);
  });
});

describe("visibleEdgeMode", () => {
  it("keeps clipped Clock ends out of mobile resize hit testing", () => {
    expect(visibleEdgeMode(485, 475, 540, 0, 15, 720, 480, 540)).toBe("move");
    expect(visibleEdgeMode(535, 480, 545, 0, 15, 720, 480, 540)).toBe("move");
    expect(visibleEdgeMode(485, 480, 540, 0, 15, 720, 480, 540)).toBe("left");
    expect(visibleEdgeMode(535, 480, 540, 0, 15, 720, 480, 540)).toBe("right");
  });
  it("resizes from the real edge that is visible on this half", () => {
    // 11:00–14:00: AM shows only the 11:00 edge, PM only the 14:00 edge.
    expect(visibleEdgeMode(660, 660, 840, 0)).toBe("left");
    expect(visibleEdgeMode(710, 660, 840, 0)).toBe("move");
    expect(visibleEdgeMode(115, 660, 840, 720)).toBe("right");
    expect(visibleEdgeMode(10, 660, 840, 720)).toBe("move");
  });

  it("treats the top of the dial as both 0 and 720", () => {
    expect(visibleEdgeMode(0, 600, 720, 0)).toBe("right");
    expect(visibleEdgeMode(719, 0, 60, 0)).toBe("left");
  });
});

describe("crossing noon", () => {
  it("moves 11:00-11:30 to 12:30 in one continuous drag", () => {
    const plan = [act("a", 660, 30)];
    const orig = { start: 660, duration: 30 };
    let track = { abs: 660, local: 660 }; // grab at 11:00
    track = trackPointer(track, 710); // 11:50, still AM
    expect(track.abs >= 720).toBe(false);
    track = trackPointer(track, 30); // 12:30, across the top
    expect(track.abs >= 720).toBe(true);
    expect(moveTarget(plan, "a", orig, track.abs - 660)).toBe(750);
  });

  it("resizes 11:00-11:30 to 11:00-14:00 in one drag", () => {
    const plan = [act("a", 660, 30)];
    const orig = { start: 660, duration: 30 };
    let track = { abs: 690, local: 690 }; // grab the 11:30 edge
    track = trackPointer(track, 120); // drag the edge to 14:00
    const span = applyDrag("right", orig, track.abs - 690, neighbours(plan, "a"));
    expect(span).toEqual({ start: 660, duration: 180 });
    expect(span.start + span.duration >= 720).toBe(true);
  });
});

describe("edgeMode", () => {
  it("resizes near an edge and moves from the middle", () => {
    expect(edgeMode(10, 0, 60)).toBe("left");
    expect(edgeMode(50, 0, 60)).toBe("right");
    expect(edgeMode(30, 0, 60)).toBe("move");
  });

  it("picks the nearer edge when both are in reach", () => {
    expect(edgeMode(3, 0, 10)).toBe("left");
    expect(edgeMode(7, 0, 10)).toBe("right");
  });

  it("wraps around the top of the dial", () => {
    expect(edgeMode(2, 710, 40)).toBe("left"); // 710 is 12 minutes before 2
    expect(edgeMode(20, 700, 35)).toBe("right"); // 35 is 15 minutes after 20
  });

  it("keeps a draggable middle in short blocks", () => {
    expect(edgeMode(5, 0, 10, 2)).toBe("move");
    expect(edgeMode(1, 0, 10, 2)).toBe("left");
    expect(edgeMode(9, 0, 10, 2)).toBe("right");
  });
});

describe("24-hour ring", () => {
  it("maps midnight, 06:00, noon and 18:00 to the compass points", () => {
    expect(dialMinute(140, 10, 1440)).toBeCloseTo(0);
    expect(dialMinute(270, 140, 1440)).toBeCloseTo(360);
    expect(dialMinute(140, 270, 1440)).toBeCloseTo(720);
    expect(dialMinute(10, 140, 1440)).toBeCloseTo(1080);
  });
  it("tracks across midnight in both directions without a day-sized jump", () => {
    expect(trackPointer({ abs: 1430, local: 1430 }, 10, 1440).abs).toBe(1450);
    expect(trackPointer({ abs: 10, local: 10 }, 1430, 1440).abs).toBe(-10);
    expect(unwrapMinutes(700, 740, 1440)).toBe(40);
  });
  it("exposes both edges of a noon-crossing block on the same ring", () => {
    expect(visibleEdgeMode(660, 660, 840, 0, 15, 1440)).toBe("left");
    expect(visibleEdgeMode(720, 660, 840, 0, 15, 1440)).toBe("move");
    expect(visibleEdgeMode(840, 660, 840, 0, 15, 1440)).toBe("right");
    expect(visibleEdgeMode(0, 1380, 1440, 0, 15, 1440)).toBe("right");
  });
  it("keeps moves and resizes within the day when dragged past midnight", () => {
    const plan = [act("late", 1380, 60)];
    const orig = { start: 1380, duration: 60 };
    const track = trackPointer({ abs: 1420, local: 1420 }, 20, 1440);
    expect(moveTarget(plan, "late", orig, track.abs - 1420)).toBe(1380);
    const back = trackPointer({ abs: 1440, local: 0 }, 1420, 1440);
    expect(applyDrag("right", orig, back.abs - 1440, neighbours(plan, "late"))).toEqual({ start: 1380, duration: 40 });
  });
});
