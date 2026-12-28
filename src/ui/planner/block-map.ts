import type { Activity, BlockDuration } from "../../core/types";
import { bookedSlots, formatBlocks, type TimeBlocks } from "../../domain/time-blocks";
import { formatClock, parseKey } from "../../domain/plan";

const shortDate = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric" });

/** A run of booked blocks is one element, even for a long event in a 10-minute Month. */
export function drawBlockMap(root: HTMLElement, plans: Map<string, readonly Activity[]>,
  rows: (TimeBlocks & { day: string })[], today: string, minute: number, duration: BlockDuration,
  from: number, to: number, format: "12h" | "24h") {
  const span = to - from;
  const clock = (time: number) => time === 1440 && format === "24h" ? "24:00" : formatClock(time, format);
  const head = root.createDiv({ cls: "tasktime-map-header" });
  head.createSpan({ text: clock(from) });
  head.createSpan({ cls: "tasktime-map-booked", text: "Booked" });
  head.createSpan({ cls: "tasktime-map-free", text: "Free" });
  head.createSpan({ text: clock(to) });
  const list = root.createDiv({ cls: "tasktime-map-days", attr: { role: "group", "aria-label": "Blocks by date" } });
  const balances = new Map(rows.map(row => [row.day, row]));
  let current: HTMLElement | undefined;
  for (const [day, plan] of plans) {
    const row = balances.get(day);
    const availability = row ? formatBlocks(row.available) + " free of " + formatBlocks(row.remaining) + " left" : "Elapsed";
    const line = list.createDiv({ cls: "tasktime-map-day", attr: { title: day + " · " + availability,
      role: "img", "aria-label": day + " · " + availability } });
    if (day === today) { current = line; line.addClass("is-today"); }
    if (plans.size > 1) line.createSpan({ cls: "tasktime-map-date", text: shortDate.format(parseKey(day)) });
    const track = line.createDiv({ cls: "tasktime-map-track" });
    track.style.setProperty("--tt-slot", (100 * duration / span) + "%");
    const slots = bookedSlots(plan, duration, from, to);
    for (let i = 0; i < slots.length;) {
      if (!slots[i]) { i++; continue; }
      const start = i * duration;
      while (slots[i]) i++;
      const run = track.createSpan({ cls: "tasktime-map-run" });
      run.style.setProperty("--tt-start", (100 * start / span) + "%");
      run.style.setProperty("--tt-end", (100 * Math.min(span, i * duration) / span) + "%");
    }
    const passed = day < today ? span : day > today ? 0 : Math.min(span, Math.max(0, minute - from));
    if (passed) track.style.setProperty("--tt-passed", (100 * passed / span) + "%");
    if (day === today && minute >= from && minute < to) track.addClass("has-now");
    if (plans.size > 1) line.createSpan({ cls: "tasktime-map-balance", text: row ? formatBlocks(row.available) : "–" });
  }
  if (plans.size > 1) {
    list.setAttribute("tabindex", "0");
    if (current) list.scrollTop = current.offsetTop - list.clientHeight / 2;
  }
}
