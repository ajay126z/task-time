import { formatDuration } from "../../domain/plan";
import type { periodBlocks } from "../../domain/time-blocks";

type Period = ReturnType<typeof periodBlocks>;

export function stripTime(minutes: number) {
  return minutes === 0 ? "0h" : formatDuration(minutes).replace("hr", "h");
}

export function blockPosition(blocks: Period) {
  return blocks.current === null
    ? blocks.completedSlots + "/" + blocks.slots + " blocks"
    : "Block " + blocks.current + "/" + blocks.slots;
}

export function drawTimeBreakdown(root: HTMLElement, blocks: Period, scheduled: number, available: number) {
  const remaining = blocks.minutes - blocks.elapsed;
  const totals = root.createDiv({ cls: "tasktime-block-totals" });
  for (const [key, label, minutes] of [
    ["capacity", "Capacity", blocks.minutes], ["elapsed", "Elapsed", blocks.elapsed],
    ["remaining", "Remaining", remaining], ["scheduled", "Scheduled", scheduled],
    ["ahead", "Scheduled ahead", remaining - available], ["available", "Available", available],
  ] as const) {
    const item = totals.createDiv({ cls: "tasktime-block-" + key });
    item.createSpan({ text: label });
    item.createEl("strong", { text: stripTime(minutes) });
  }
}
