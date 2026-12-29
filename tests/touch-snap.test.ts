import { describe, expect, it } from "vitest";
import { touchSnap } from "../src/ui/calendar/touch-snap";
import { registerTimeTouch } from "../src/ui/calendar/touch-hold";

const orig = { start: 480, duration: 37 };
const plan = [{ id: "meeting", name: "Meeting", start: 600, duration: 45 }];

describe("mobile activity editing", () => {
  it("aligns with either side of a neighbor without rounding the duration", () => {
    const move = touchSnap("move", orig, 0, 1440, 10);
    expect(move(565, plan)).toEqual({ span: { start: 563, duration: 37 }, error: undefined });
    expect(move(644, plan).span).toEqual({ start: 645, duration: 37 });
    expect(move(580, plan).error).toBe("Time occupied");
    expect(move(580, plan, "meeting").error).toBeUndefined();
  });

  it("resists jitter in both directions and resets on a new date", () => {
    const move = touchSnap("move", orig, 0, 1440, 10);
    expect([540, 545.5, 546.2, 545, 543].map(m => move(m, []).span.start)).toEqual([540,540,550,550,540]);
    expect(move(545.5, [], undefined, "2026-12-30").span.start).toBe(550);
  });

  it("keeps the opposite edge exact and rejects short or clipped spans", () => {
    const end = touchSnap("right", { start: 483, duration: 37 }, 480, 600, 5);
    expect(end(538, []).span).toEqual({ start: 483, duration: 57 });
    expect(end(490, []).error).toMatch(/Minimum/);
    expect(end(610, []).error).toMatch(/Outside/);
    const start = touchSnap("left", orig, 450, 600, 10);
    expect(start(492, []).span).toEqual({ start: 490, duration: 27 });
  });

  it("interrupts an overlay edit on a second touch and removes its listener", () => {
    const doc = new EventTarget() as Document;
    let cancelled = 0;
    const release = registerTimeTouch(doc, 1, () => true, () => { cancelled++; });
    const down = (pointerId: number, pointerType = "touch") =>
      doc.dispatchEvent(Object.assign(new Event("pointerdown"), { pointerId, pointerType }));
    down(1);
    down(2, "mouse");
    expect(cancelled).toBe(0);
    down(2);
    expect(cancelled).toBe(1);
    release();
    down(3);
    expect(cancelled).toBe(1);
  });
});

describe("touch edits at cropped day boundaries", () => {
  const early = { start: 510, duration: 90 };
  const late = { start: 960, duration: 90 };
  it("keeps the original hidden endpoint when resizing the visible one", () => {
    expect(touchSnap("right", early, 540, 1020, 5)(630, [])).toEqual({ span: { start: 510, duration: 120 } });
    expect(touchSnap("left", late, 540, 1020, 5)(930, [])).toEqual({ span: { start: 930, duration: 120 } });
  });
  it("rejects hidden moves, edits past the viewport and overlaps", () => {
    expect(touchSnap("move", early, 540, 1020, 5)(520, []).error).toBe("Outside visible hours");
    expect(touchSnap("right", early, 540, 1020, 5)(540, []).error).toBe("Outside visible hours");
    expect(touchSnap("left", late, 540, 1020, 5)(1020, []).error).toBe("Outside visible hours");
    expect(touchSnap("right", early, 540, 1020, 5)(1030, []).error).toBe("Outside visible hours");
    expect(touchSnap("right", early, 540, 1020, 5)(630, plan).error).toBe("Time occupied");
  });
});
