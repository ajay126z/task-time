import { describe, expect, it } from "vitest";
import { paintChoices, paintRange, tileGaps } from "../src/domain/block-paint";

describe("activity painting", () => {
  it("merges overlapping entries and clips both ends of the tile", () => {
    expect(tileGaps({ start: 510, duration: 60 }, [
      { start: 540, duration: 10 }, { start: 500, duration: 15 },
      { start: 535, duration: 10 }, { start: 560, duration: 35 },
    ])).toEqual([{ start: 515, duration: 20 }, { start: 550, duration: 10 }]);
  });

  it("stays in the anchor gap, including a hold that starts halfway through a tile", () => {
    const gap = { freeStart: 535, freeEnd: 625 };
    const range = (a: number, b: number) => paintRange(gap, a, b, 510, 720, 60);
    expect(range(535, 535)).toEqual({ start: 535, duration: 35 });
    expect(range(535, 690)).toEqual({ start: 535, duration: 90 });
    expect(range(570, 510)).toEqual(range(535, 690));
    expect(paintRange(gap, 570, 570, 510, 595, 60)).toEqual({ start: 570, duration: 25 });
  });

  const data = { timedTaskFormat: "mixed" as const, activityColorsEnabled: true,
    activityColors: [{ tag: "#work/deep-work", color: "#123456" }] };
  const task = { id: "1", name: "Read [[Notes]] ^id", done: true, start: 540, duration: 60 };
  it("offers tagged presets and distinct visible types without completion, identifiers or all-day items", () => {
    expect(paintChoices(data, [task, task, { ...task, plainBullet: true }, { ...task, name: "Skip", allDay: true }]))
      .toEqual([{ name: "Deep work #work/deep-work", event: false }, { name: "Read [[Notes]]", event: false },
        { name: "Read [[Notes]]", event: true }]);
  });
  it.each(["checkbox", "bullet"] as const)("respects %s format with colors disabled", timedTaskFormat => {
    const choices = paintChoices({ ...data, timedTaskFormat, activityColorsEnabled: false }, [task]);
    expect(choices.map(c => c.name)).toEqual(["Work", "Meeting", "Break", "Read [[Notes]]"]);
    expect(choices.every(c => c.event === (timedTaskFormat === "bullet"))).toBe(true);
  });
});
