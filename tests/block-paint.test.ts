import { describe, expect, it, vi } from "vitest";
import { saveStroke } from "../src/ui/planner/paint-palette";

vi.mock("obsidian", () => ({}));
import { paintName, paintChoices, paintRange, tileGaps } from "../src/domain/block-paint";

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
  it("offers distinct scheduled types without completion, identifiers or all-day items", () => {
    expect(paintChoices(data, [task, task, { ...task, plainBullet: true }, { ...task, name: "Skip", allDay: true }]))
      .toEqual([{ name: "Read [[Notes]]", event: false },
        { name: "Read [[Notes]]", event: true }]);
  });
  it("keeps every distinct timed activity available with a large category list", () => {
    const activityColors = Array.from({ length: 46 }, (_, n) => ({ tag: "#task/a" + n, color: "#123456" }));
    const entries = activityColors.map(rule => ({ ...task, name: "Read " + rule.tag }));
    expect(paintChoices({ ...data, activityColors }, entries)).toHaveLength(46);
  });
  it("uses the category for a blank brush and preserves custom names and unrelated tags", () => {
    const brush = { open: true, name: "", tag: "#work/deep-work", event: true };
    expect(paintName(brush, data.activityColors)).toBe("Deep work #work/deep-work");
    brush.name = "Read [[Notes]] #other";
    expect(paintName(brush, data.activityColors)).toBe("Read [[Notes]] #other #work/deep-work");
    expect(paintName(brush, [])).toBe(brush.name);
  });
  it("keeps the brush for repeated strokes and avoids overlapping saves", async () => {
    const brush = { open: true, name: "Review [[Notes]]", tag: "#work/deep-work", event: true };
    const addActivity = vi.fn().mockResolvedValue(true);
    const plugin = { data, addActivity } as unknown as Parameters<typeof saveStroke>[1];
    const day = "2027-01-01";
    const first = saveStroke(brush, plugin, day, 540, 15);
    await saveStroke(brush, plugin, day, 540, 15);
    await first;
    await saveStroke(brush, plugin, day, 630, 15);
    expect(addActivity.mock.calls).toEqual([540, 630].map(start => [day, {
      name: "Review [[Notes]] #work/deep-work", start, duration: 15, plainBullet: true,
    }]));
  });
  it.each(["checkbox", "bullet"] as const)("respects %s format with colors disabled", timedTaskFormat => {
    const choices = paintChoices({ ...data, timedTaskFormat, activityColorsEnabled: false }, [task]);
    expect(choices.map(c => c.name)).toEqual(["Read [[Notes]]"]);
    expect(choices.every(c => c.event === (timedTaskFormat === "bullet"))).toBe(true);
  });
});
