import { FuzzySuggestModal, Notice, type Setting, type TFile } from "obsidian";
import type TaskTimePlugin from "../main";
import { DEFAULT_REPEAT_NOTE, repeatNotePath } from "../core/repeat-path";
import { checkRepeatNote, createRepeatNote } from "../application/repeat-storage";
import { findDailyNote } from "../integrations/daily";
import { confirmAction } from "./confirm-action";

type Row = (name: string, desc: string, render: (setting: Setting) => void) => void;

export function repeatSettings(plugin: TaskTimePlugin, row: Row, update: () => void) {
  const data = plugin.data;
  row("Enable repeating tasks and events", "Preview Markdown rules in Day, Week and Month without creating Daily Notes. Only saving or changing an occurrence writes it to a Daily Note.", setting => {
    setting.addToggle(toggle => toggle.setValue(data.repeatsEnabled).onChange(async enabled => {
      data.repeatsEnabled = enabled;
      await plugin.persist();
      update();
    }));
  });
  row("Hide repeat metadata in Live Preview", "Keep repeat comments in Markdown. Switch to Source mode to inspect them.", setting => {
    setting.addToggle(toggle => toggle.setValue(data.hideRepeatMetadata).onChange(async hidden => {
      data.hideRepeatMetadata = hidden;
      plugin.updateRepeatPreview();
      await plugin.persist();
    }));
  });
  if (!data.repeatsEnabled) return;
  const { app } = plugin;
  const selected = data.repeatNotePath;
  const current = () => data.repeatsEnabled && selected === data.repeatNotePath;
  const run = async (action: () => Promise<void>) => {
    try { if (current()) await action(); }
    catch (error) { new Notice("TaskTime: " + (error instanceof Error ? error.message : String(error)), 9000); }
  };
  const select = async (file: TFile) => {
    if (!current()) return;
    if (repeatNotePath(file.path) !== file.path || !app.vault.getFileByPath(file.path)) throw new Error("Choose an available Markdown note.");
    data.repeatNotePath = file.path;
    await plugin.persist();
    update();
  };
  const resolve = () => {
    const file = app.vault.getFileByPath(selected);
    if (!file) throw new Error("Rules note missing. Choose another note or create a new one.");
    return file;
  };
  row("Repeat rules note", selected || "Choose an existing Markdown note or create one below.", setting => {
    setting.addButton(button => button.setButtonText("Choose note").onClick(() => {
      class NotePicker extends FuzzySuggestModal<TFile> {
        getItems() { return app.vault.getMarkdownFiles(); }
        getItemText(file: TFile) { return file.path; }
        onChooseItem(file: TFile) { void run(() => select(file)); }
      }
      const picker = new NotePicker(app);
      picker.setPlaceholder("Find a repeat rules note by name or folder");
      picker.open();
    }));
    if (selected) setting.addButton(button => button.setButtonText("Open").onClick(() => run(async () => {
      await app.workspace.getLeaf(false).openFile(resolve());
    })));
  });
  if (selected) row("Manage repeats", "Edit future dates, restore skips and review saved or moved entries.", setting => {
    setting.addButton(button => button.setButtonText("Manage").onClick(() => void plugin.manageRepeats()));
  });
  if (selected) row("Check repeat rules", "Validate rules and linked copies on the listed dates. No notes are changed.", setting => {
    setting.addButton(button => button.setButtonText("Check").onClick(() => run(async () => {
      const context = { app, noteSource: data.noteSource, journalName: data.journalName };
      const result = await checkRepeatNote(app.vault, resolve(), data.noteHeading, date => {
        if (!current()) throw new Error("Repeat settings changed. Run the check again.");
        return findDailyNote(date, context);
      });
      if (!current()) return;
      const message = result.issues.length ? result.issues.length + (result.issues.length === 1 ? " issue. " : " issues. ") + result.issues.slice(0, 3).join(" · ")
        : result.rules ? "Valid rules: " + result.rules + ". Verified copies: " + result.saved + "."
          : "No rules found. Add a tasktime-repeat block to this note.";
      setting.setDesc(message);
      new Notice(message, 9000);
    })));
  });
  if (selected) row("Review recovery", "Inspect an interrupted save. Confirm a rules-only repair when the surviving copy is unambiguous.", setting => {
    setting.addButton(button => button.setButtonText("Review").onClick(() => run(async () => {
      const message = await plugin.recoverRepeat();
      setting.setDesc(message);
      new Notice(message);
    })));
  });
  row("Create repeat rules note", "Enter a vault-relative path. Missing folders will be created after confirmation.", setting => {
    let path = DEFAULT_REPEAT_NOTE;
    setting.addText(text => text.setPlaceholder(DEFAULT_REPEAT_NOTE).setValue(path).onChange(value => { path = value; }));
    setting.addButton(button => button.setButtonText("Create").onClick(() => run(async () => {
      const file = await createRepeatNote(app.vault, path, async target =>
        await confirmAction(app, "Create repeat rules note?", "Create “" + target + "” and select it as your rules note?", "Create and select") && current());
      if (file) await select(file);
    })));
  });
}
