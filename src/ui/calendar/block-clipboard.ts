import { noticeText } from "../task-links";
import { Menu, Notice } from "obsidian";
import type { Activity } from "../../core/types";
import { duplicatePreset } from "../../domain/duplicate";
import { weekStart } from "../../domain/weekly";
import { bindTaskContext } from "../task-actions";
import { mobileUI } from "../mobile";
import { taskDragActive } from "./drag-lifecycle";

type Save = (day: string, input: Omit<Activity, "id">, nested?: string) => Promise<boolean>;

/** One in-memory snapshot per planner mode. Never read or overwrite the OS clipboard. */
export class BlockClipboard {
  private copies = new Map<boolean, { source: string; preset: ReturnType<typeof duplicatePreset> }>();
  constructor(private save: Save, private first: () => number, private open: (day: string, target: string, newLeaf: boolean) => void) {}

  copy(single: boolean, source: string, task: Activity) {
    this.copies.set(single, { source, preset: duplicatePreset(task, task.start) });
  }
  available(single: boolean, day: string) {
    const copy = this.copies.get(single);
    if (!copy) return false;
    return single ? copy.source === day : weekStart(copy.source, this.first()) === weekStart(day, this.first());
  }
  paste(single: boolean, day: string, start: number) {
    const copy = this.copies.get(single);
    if (!copy || !this.available(single, day)) return Promise.resolve(false);
    const { name, duration, plainBullet, nested } = copy.preset;
    return this.save(day, { name, start, duration, plainBullet }, nested);
  }
  actions(single: boolean) {
    return {
      copy: (day: string, task: Activity) => {
        this.copy(single, day, task);
        new Notice(noticeText("Copied · " + task.name, (target, newLeaf) => this.open(day, target, newLeaf)), 1800);
      },
      available: (day: string) => this.available(single, day),
      paste: (day: string, start: number) => { void this.paste(single, day, start); },
      clear: () => this.copies.delete(single),
    };
  }
}

export type BlockActions = ReturnType<BlockClipboard["actions"]>;

export function bindBlockShortcut(button: HTMLElement, key: "c" | "v", run: () => void) {
  button.setAttribute("aria-keyshortcuts", key === "c" ? "Control+C Meta+C" : "Control+V Meta+V");
  button.addEventListener("pointerdown", event => {
    if (event.pointerType !== "mouse" || event.button || !event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    button.focus({ preventScroll: true });
  });
  button.addEventListener("keydown", event => {
    if (event.target !== button || event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
        !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== key) return;
    const doc = button.ownerDocument;
    if (doc.activeElement !== button || taskDragActive(doc) || doc.querySelector(".modal-container, [role=dialog], .menu") ||
        doc.getSelection()?.toString()) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run();
  });
}

export function bindPaste(button: HTMLButtonElement, actions: BlockActions, day: string, start: number, create: () => void) {
  const paste = () => actions.paste(day, start);
  bindBlockShortcut(button, "v", () => {
    if (actions.available(day)) paste();
    else new Notice("Copy a block in this period first.");
  });
  const open = (point: { x: number; y: number }) => {
    if (!actions.available(day)) return;
    const menu = new Menu();
    menu.addItem(item => item.setTitle("Paste here").setIcon("clipboard-paste").onClick(paste));
    menu.addItem(item => item.setTitle("Add task or event…").setIcon("plus").onClick(create));
    menu.addItem(item => item.setTitle("Clear copy").setIcon("x").onClick(() => { actions.clear(); }));
    menu.showAtPosition(point);
  };
  bindTaskContext(button, open);
  return (event: MouseEvent) => {
    if (event.shiftKey) return;
    if (actions.available(day) && (mobileUI(button.ownerDocument) || ("pointerType" in event && event.pointerType === "touch"))) {
      open({ x: event.clientX, y: event.clientY });
    } else create();
  };
}
