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
it("offers repeat commands only after a rules note is selected", () => {
  const commands: Command[] = [];
  const plugin = { data: configuration(null), addRibbonIcon: vi.fn(), addCommand: (c: Command) => commands.push(c),
    createRepeatRule: vi.fn(), manageRepeats: vi.fn(), addTodaysRepeats: vi.fn() };
  registerPlannerCommands(plugin as unknown as TaskTimePlugin, vi.fn());
  for (const id of ["create-repeat-rule", "manage-repeats", "add-todays-repeats"]) {
    const cmd = commands.find(c => c.id === id)!;
    plugin.data.repeatsEnabled = false;
    expect(cmd.checkCallback!(true)).toBe(false);
    plugin.data.repeatsEnabled = true;
    plugin.data.repeatNotePath = "Rules.md";
    expect(cmd.checkCallback!(true)).toBe(true);
    cmd.checkCallback!(false);
  }
  expect(plugin.createRepeatRule).toHaveBeenCalledOnce();
  expect(plugin.manageRepeats).toHaveBeenCalledOnce();
  expect(plugin.addTodaysRepeats).toHaveBeenCalledOnce();
});

it("gates the future command and only dispatches the open Markdown file on execution", () => {
  const commands: Command[] = [];
  const file = { path: "Days/2037-02-03.md", extension: "md" };
  const getActiveFile = vi.fn((): typeof file | null => file);
  const plugin = { data: configuration({ repeatsEnabled: true, repeatNotePath: "Rules.md" }),
    app: { workspace: { getActiveFile } }, addRibbonIcon: vi.fn(), addCommand: (c: Command) => commands.push(c),
    addFutureRepeats: vi.fn() };
  registerPlannerCommands(plugin as unknown as TaskTimePlugin, vi.fn());
  const run = commands.find(c => c.id === "add-future-repeats")!.checkCallback!;
  expect(run(false)).toBe(false);
  plugin.data.generateFutureRepeats = true;
  getActiveFile.mockReturnValueOnce(null);
  expect(run(true)).toBe(false);
  expect(run(true)).toBe(true);
  expect(plugin.addFutureRepeats).not.toHaveBeenCalled();
  expect(run(false)).toBe(true);
  expect(plugin.addFutureRepeats).toHaveBeenCalledWith(file);
});
