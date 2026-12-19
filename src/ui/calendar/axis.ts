import { formatClock } from "../../domain/plan";
import { fittedTickStep } from "./fit";

export function axisLabel(minute: number, fmt: "24h" | "12h"): string {
  if (minute % 60) return formatClock(minute, fmt);
  const hour = minute / 60;
  if (fmt === "24h") return String(hour).padStart(2, "0");
  return `${hour % 12 || 12} ${hour % 24 >= 12 ? "PM" : "AM"}`;
}

/** Always label the cropped start, then resume regular clock ticks. */
export function* clockTicks(from: number, to: number, step: number) {
  yield from;
  for (let minute = from + step - from % step; minute < to; minute += step) yield minute;
}

/** Reserve room for the inward-facing end label even when the tick step skips it. */
export function horizontalTicks(from: number, to: number, scale: number, showEnd: boolean, fmt: "24h" | "12h") {
  const step = fittedTickStep(scale);
  const ticks: number[] = [];
  for (const minute of clockTicks(from, to, step)) {
    if (from % 60 && minute !== from && (minute - from) * scale < (fmt === "12h" ? 62 : 40)) continue;
    if (showEnd && minute !== from && (to - minute) * scale < (fmt === "12h" ? 96 : 54)) break;
    ticks.push(minute);
  }
  if (showEnd) ticks.push(to);
  return ticks;
}
