import { expect, it, vi } from "vitest";
import { registerPlannerCommands } from "../src/application/commands";
import { configuration } from "../src/core/config";
import type { Command } from "obsidian";
import type TaskTimePlugin from "../src/main";

it("registers unique community-ready IDs and routes both open commands", async () => {
  const commands: Command[] = [];
  const sidebar = vi.fn(async () => {}), main = vi.fn(async () => {});
  const plugin = { data: configuration(null), addRibbonIcon: vi.fn(), addCommand: (c: Command) => commands.push(c), openInMainPane: main };
  registerPlannerCommands(plugin as unknown as TaskTimePlugin, sidebar);
  const ids = commands.map(c => c.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(ids.some(id => id.includes("tasktime"))).toBe(false);
  await commands.find(c => c.id === "open-sidebar")!.callback!();
  await commands.find(c => c.id === "open-main-pane")!.callback!();
  expect(sidebar).toHaveBeenCalledOnce(); expect(main).toHaveBeenCalledOnce();
});
