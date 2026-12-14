import { formatClock } from "../../domain/plan";
import { fittedTickStep } from "./fit";

export function axisLabel(minute: number, fmt: "24h" | "12h"): string {
  if (minute % 60) return formatClock(minute, fmt);
  const hour = minute / 60;
  if (fmt === "24h") return String(hour).padStart(2, "0");
  return `${hour % 12 || 12} ${hour % 24 >= 12 ? "PM" : "AM"}`;
}

/** Reserve room for the inward-facing end label even when the tick step skips it. */
export function horizontalTicks(from: number, to: number, scale: number, showEnd: boolean, fmt: "24h" | "12h") {
  const step = fittedTickStep(scale);
  const ticks: number[] = [];
  for (let minute = from; minute < to; minute += step) {
    if (showEnd && minute !== from && (to - minute) * scale < (fmt === "12h" ? 96 : 54)) break;
    ticks.push(minute);
  }
  if (showEnd) ticks.push(to);
  return ticks;
}
