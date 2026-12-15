import { setTooltip } from "obsidian";
import type { Activity, TaskTimeData } from "../../core/types";
import { periodBlocks } from "../../domain/time-blocks";
import { visibleWeekDays } from "../../domain/weekly";

export function drawBlockSummary(root: HTMLElement, mode: "day" | "week", date: string, today: string,
  nowMin: number, data: TaskTimeData, getPlan: (day: string) => readonly Activity[]) {
  if (!data.timeBlocksEnabled) return;
  const clock = mode === "day" && data.dayLayout === "circle";
  // The clock already presents counts, so it only needs today's progress.
  if (clock && date !== today) return;
  const days = mode === "week" ? visibleWeekDays(date, data) : [date];
  const { rows, remaining, available, elapsed, minutes } = periodBlocks(days, today, nowMin, data.blockDuration, getPlan);
  if (!rows.length) return;

  const group = root.createDiv({ cls: "tasktime-block-summary" });
  const percent = Math.floor(100 * elapsed / minutes);
  const label = mode === "day" ? "Day" : "Week";
  const current = mode === "day" && !clock ? rows[0].current : null;
  group.createSpan({ text: current ? `Block ${current}/${rows[0].total}` : label });
  group.createEl("progress", { cls: "tasktime-block-progress", attr: {
    max: String(minutes), value: String(elapsed), "aria-label": `${label} elapsed`, "aria-valuetext": `${percent}% elapsed`,
  } });
  group.createSpan({ text: `${percent}%` });
  if (!clock) {
    group.createSpan({ cls: "tasktime-block-free", text: `${available} free` });
    group.createSpan({ text: `${remaining} left · ${data.blockDuration}m` });
  }
  const scope = mode === "week" ? "Displayed days" : "Day";
  const details = rows.map(row => `${row.day} · ${row.available} free of ${row.remaining} left`);
  setTooltip(group, [`${scope} · ${percent}% elapsed · ${data.blockDuration}-minute blocks`, ...details].join("\n"));
}
