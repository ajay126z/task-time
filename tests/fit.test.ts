import { expect, it } from "vitest";
import { clockCornerSpace, fittedVerticalScale, fittedHorizontalScale, horizontalZoom, fittedClockSize, fittedMinuteScale, fittedTickStep } from "../src/ui/calendar/fit";
it("fits full-day and cropped time ranges at 100% and expands relative to fit when zooming", () => {
  for (const minutes of [1440, 480, 120]) for (const width of [240, 740, 1200]) {
    expect(fittedMinuteScale(minutes, width) * minutes).toBeCloseTo(width);
    expect(fittedMinuteScale(minutes, width, 2) * minutes).toBeCloseTo(width * 2);
  }
  expect(fittedMinuteScale(480, 0, 2)).toBe(2);
});
it("spaces labels legibly on narrow views and fits the clock without its old fixed cap", () => {
  expect(fittedTickStep(240 / 1440)).toBe(360);
  expect(fittedTickStep(2)).toBe(30);
  expect(fittedClockSize(1000, 1000)).toBe(600);
  expect(fittedClockSize(260, 1000)).toBe(260);
  expect(fittedClockSize(260, 1000, 2)).toBe(520);
  expect(fittedClockSize(980, 1000, 0.5, 720)).toBe(720);
  expect(fittedClockSize(320, 1000, 0.5, 420)).toBe(320);
  expect(fittedClockSize(320, 1000, 1, 250)).toBe(500);
});

it("keeps horizontal grids filling the pane below 100% and uses the fitted zoom for anchoring", () => {
  for (const minutes of [1440, 480, 120]) for (const width of [240, 740, 1200]) {
    for (const zoom of [.5, .75, 1]) expect(fittedHorizontalScale(minutes, width, zoom) * minutes).toBeCloseTo(width);
    expect(fittedHorizontalScale(minutes, width, 2) * minutes).toBeCloseTo(width * 2);
  }
  expect(horizontalZoom(.5)).toBe(1);
  expect(horizontalZoom(2)).toBe(2);
});

it("floors vertical zoom at viewport height for full-day and cropped calendars", () => {
  for (const height of [240, 640, 1200]) for (const zoom of [.5, .75, 1, 2]) {
    expect(fittedVerticalScale(480, height, zoom, true) * 480).toBeCloseTo(height * Math.max(1, zoom));
    expect(fittedVerticalScale(1440, height, zoom) * 1440).toBeCloseTo(Math.max(height, 1056 * zoom));
  }
  expect(fittedVerticalScale(480, 0, .5, true)).toBeCloseTo(44 / 120);
});

it("keeps clock controls outside the ring at compact and enlarged zoom", () => {
  expect(clockCornerSpace(320, 160, 28)).toBeGreaterThan(95);
  expect(clockCornerSpace(320, 320, 28)).toBeLessThan(80);
  expect(clockCornerSpace(320, 420, 28)).toBe(0);
  expect(clockCornerSpace(320, 40, 28)).toBe(140);
});

it("separates adjacent ten-minute mobile targets without changing desktop fit", () => {
  for (const width of [80, 176, 320, 390]) {
    for (const zoom of [.5, 1, 2, 4]) {
      const scale = fittedHorizontalScale(1440, width, zoom, 1, true);
      expect(scale * 10).toBeGreaterThanOrEqual(15);
      expect(6 / scale).toBeLessThanOrEqual(4);
      expect(fittedHorizontalScale(1440, width, zoom) * 1440).toBeCloseTo(width * Math.max(1, zoom));
    }
  }
  expect(fittedHorizontalScale(120, 390, 1, 1, true)).toBe(390 / 120);
});
