import { clampZoom, DAY_DEFAULT_ZOOM } from "./zoom";
/** Zoom is relative to fitting the visible time range, not a fixed 24-hour canvas. */
export function fittedMinuteScale(minutes: number, width: number, zoom = 1, fallback = 1): number {
  return (Number.isFinite(width) && width > 0 ? width / Math.max(1, minutes) : fallback) * clampZoom(zoom);
}
export function fittedTickStep(scale: number): number {
  return [10, 15, 30, 60, 120, 180, 240, 360, 720].find(step => step * scale >= 44) ?? 720;
}
export function fittedClockSize(width: number, height: number, zoom = 1, available?: number): number {
  if (available && width > 0) return Math.min(width, available) * clampZoom(zoom) / DAY_DEFAULT_ZOOM;
  return Math.max(1, Math.min(width > 0 ? width : 300, height > 0 ? height * .6 : 300)) * clampZoom(zoom);
}

/** Once the full time range fits, zooming out must not leave an empty canvas. */
export function horizontalZoom(zoom = 1): number { return Math.max(1, clampZoom(zoom)); }
export function fittedHorizontalScale(minutes: number, width: number, zoom = 1, fallback = 1, mobile = false): number {
  // At least 15px per 10-minute entry keeps adjacent touch targets separate.
  const base = fittedMinuteScale(minutes, width, 1, fallback);
  return (mobile ? Math.max(1.5, base) : base) * horizontalZoom(zoom);
}

/** Sticky day label, plus either the All-day count or the full list. */
export function weekFixedWidth(hidden: boolean, compact = false): number {
  return hidden ? 88 : compact ? 144 : 228;
}

/** Preserve normal full-day density, but never shrink the grid below its viewport. */
export function fittedVerticalScale(minutes: number, height: number, zoom = 1, fitHours = false, fallback = 44 / 60): number {
  const fit = Number.isFinite(height) && height > 0 ? height / Math.max(1, minutes) : 0;
  const base = fitHours && fit > 0 ? fit : fallback;
  return Math.max(fit, base * clampZoom(zoom));
}

/** Width of each free upper corner, measured at the bottom of the controls. */
export function clockCornerSpace(width: number, diameter: number, controlHeight: number): number {
  if (!diameter || diameter > width) return 0;
  const depth = Math.min(controlHeight, diameter / 2);
  return width / 2 - Math.sqrt(depth * (diameter - depth));
}
