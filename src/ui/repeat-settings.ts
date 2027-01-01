import { AbstractInputSuggest, FuzzySuggestModal, Notice, type Setting, type SettingDefinitionGroup, type SettingGroupItem, type TFile } from "obsidian";
import type TaskTimePlugin from "../main";
import { HEADING_LEVELS, normalizeHeadingLevel, normalizeRepeatHeading } from "../core/config";
import { DEFAULT_REPEAT_NOTE, repeatNotePath } from "../core/repeat-path";
import { checkRepeatNote, createRepeatNote } from "../application/repeat-storage";
import { confirmAction } from "./confirm-action";

function rows(items: SettingGroupItem[]) {
  return (name: string, desc: string, render: (setting: Setting) => void) => {
    items.push({ name, desc, render });
  };
}

export function repeatSettings(plugin: TaskTimePlugin, update: () => void, mobile = false): SettingDefinitionGroup[] {
  const data = plugin.data;
  const main: SettingGroupItem[] = [];
  const options: SettingDefinitionGroup[] = [{ type: "group", heading: "Repeats", items: main }];
  const row = rows(main);
  row("Enable repeating tasks and events", "Use templates to create independent copies in Daily Notes.", setting => {
    setting.addToggle(toggle => toggle.setValue(data.repeatsEnabled).onChange(async enabled => {
      data.repeatsEnabled = enabled;
      await plugin.persist();
      update();
    }));
  });
  if (!data.repeatsEnabled) return options;

  const { app } = plugin;
  const selected = data.repeatNotePath;
  const available = !!selected && !!app.vault.getFileByPath(selected);
  if (available) row("Manage repeats", "Edit templates, skip dates and restore occurrences.", setting => {
    setting.addButton(button => button.setButtonText("Manage").onClick(() => void plugin.manageRepeats()));
  });

  const section = (heading: string) => {
    const items: SettingGroupItem[] = [];
    options.push({ type: "group", heading, items });
    return rows(items);
  };
  const preference = section(mobile ? "Previews and automation" : "Calendar and Daily Notes");
  const toggleOption = (key: "showFutureRepeats" | "autoGenerateRepeats" | "askForRepeatNote" | "generateMissedRepeats" | "generateFutureRepeats", name: string, desc: string) => {
    preference(name, desc, setting => {
      setting.addToggle(toggle => toggle.setValue(data[key]).onChange(async value => {
        data[key] = value;
        await plugin.persist();
        update();
      }));
    });
  };
  toggleOption("showFutureRepeats", "Show future previews", "Show upcoming occurrences on the calendar. Hidden previews still reserve time.");
  toggleOption("autoGenerateRepeats", "Automatically generate today’s copies", "Create independent entries at startup, when the day changes or when today’s Daily Note appears. Conflicts stay in preview.");
  if (data.autoGenerateRepeats) {
    toggleOption("askForRepeatNote", "Ask to create missing Daily Notes", "When off, automatic copies wait for an existing Daily Note.");
    toggleOption("generateMissedRepeats", "Generate missed occurrences", "Also fill existing Daily Notes from the previous seven days at startup and on day changes.");
  }
  toggleOption("generateFutureRepeats", "Generate repeats in new future Daily Notes",
    "Copy matching tasks and events when you create a future Daily Note. Works even with previews hidden. Existing notes stay unchanged.");
  const setup = available || mobile ? section("Rules note") : row;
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
  const description = available ? selected : selected ? "Missing note · " + selected + ". Restore it from trash or a backup to recover previous rules." : "Choose an existing note or create one below.";
  setup("Repeat rules note", description, setting => {
    if (available) setting.addButton(button => button.setButtonText("Open").onClick(() => run(async () => {
      await app.workspace.getLeaf(false).openFile(resolve());
    })));
    setting.addButton(button => button.setButtonText(available ? "Change" : "Choose note").onClick(() => {
      class NotePicker extends FuzzySuggestModal<TFile> {
        getItems() { return app.vault.getMarkdownFiles(); }
        getItemText(file: TFile) { return file.path; }
        onChooseItem(file: TFile) { void run(() => select(file)); }
      }
      const picker = new NotePicker(app);
      picker.setPlaceholder("Find a repeat rules note by name or folder");
      picker.open();
    }));
  });
  if (!available) {
    const initial = selected || DEFAULT_REPEAT_NOTE;
    const split = initial.lastIndexOf("/");
    let folder = split < 0 ? "" : initial.slice(0, split);
    let name = initial.slice(split + 1).replace(/\.md$/i, "");
    let preview: Setting | undefined;
    const destination = () => {
      const base = name.trim();
      if (!base || base.includes("/")) return "";
      const prefix = folder.trim().replace(/\/$/, "");
      const filename = /\.md$/i.test(base) ? base : base + ".md";
      return repeatNotePath(prefix ? prefix + "/" + filename : filename);
    };
    const describe = () => destination() || "Enter a valid folder and note name.";
    const refreshPreview = () => preview?.setDesc(describe());

    setup("Choose folder", "Search vault folders or type a new folder. Leave blank for the vault root.", setting => {
      setting.addText(text => {
        const change = (value: string) => { folder = value; refreshPreview(); };
        text.setPlaceholder("Vault root").setValue(folder).onChange(change);
        class FolderSuggest extends AbstractInputSuggest<string> {
          getSuggestions(query: string) {
            const search = query.trim().toLowerCase();
            return app.vault.getAllFolders(false).map(item => item.path)
              .filter(path => path.toLowerCase().includes(search))
              .sort((a, b) => a.localeCompare(b));
          }
          renderSuggestion(path: string, el: HTMLElement) { el.setText(path); }
        }
        new FolderSuggest(app, text.inputEl).onSelect(path => {
          text.setValue(path);
          change(path);
        });
      });
    });
    setup("Repeat note name", "The .md extension is optional.", setting => {
      setting.addText(text => text.setPlaceholder("Note name").setValue(name).onChange(value => {
        name = value;
        refreshPreview();
      }));
    });
    setup("Create repeat rules note", describe(), setting => {
      preview = setting;
      setting.setDesc(describe());
      setting.addButton(button => button.setButtonText("Create").onClick(() => run(async () => {
        const path = destination();
        if (!path) throw new Error(describe());
        const file = await createRepeatNote(app.vault, path, async target =>
          await confirmAction(app, "Create repeat rules note?", "Create “" + target + "” and any missing folders? This starts a fresh rules note.", "Create and select") && current());
        if (file) await select(file);
      })));
    });
  }

  if (available) {
    setup("Repeat heading", "Leave blank to append at the end. Use {title} for the task or event name.", setting => {
      setting.addText(text => text.setPlaceholder("Repeating entries").setValue(data.repeatHeading).onChange(async value => {
        const hadHeading = Boolean(data.repeatHeading);
        data.repeatHeading = normalizeRepeatHeading(value);
        await plugin.persist();
        if (hadHeading !== Boolean(data.repeatHeading)) update();
      }));
    });
    if (data.repeatHeading) setup("Repeat heading level", "Only used when creating a heading.", setting => {
      setting.addDropdown(dd => {
        for (const n of HEADING_LEVELS) dd.addOption(String(n), "H" + n + " (" + "#".repeat(n) + ")");
        dd.setValue(String(data.repeatHeadingLevel)).onChange(async value => {
          data.repeatHeadingLevel = normalizeHeadingLevel(Number(value));
          await plugin.persist();
        });
      });
    });
    setup("Add divider before repeat rules", "Separate new templates with --- even without a heading.", setting => {
      setting.addToggle(toggle => toggle.setValue(data.repeatHeadingSeparator).onChange(async value => {
        data.repeatHeadingSeparator = value;
        await plugin.persist();
      }));
    });
    const tool = section(mobile ? "Checks and recovery" : "Maintenance");
    tool("Check repeat rules", "Check templates, generated dates and skips without changing notes.", setting => {
      setting.addButton(button => button.setButtonText("Check").onClick(() => run(async () => {
        const result = await checkRepeatNote(app.vault, resolve());
        if (!current()) return;
        const message = result.issues.length ? result.issues.length + (result.issues.length === 1 ? " issue. " : " issues. ") + result.issues.slice(0, 3).join(" · ")
          : result.rules ? "Valid rules: " + result.rules + ". Generated dates: " + result.generated + "."
            : "No rules found. Add a tasktime-repeat block to this note.";
        setting.setDesc(message);
        new Notice(message, 9000);
      })));
    });
    tool("Review recovery", "Review an interrupted copy before repairing the rules note.", setting => {
      setting.addButton(button => button.setButtonText("Review").onClick(() => run(async () => {
        const message = await plugin.recoverRepeat();
        setting.setDesc(message);
        new Notice(message);
      })));
    });
  }
  return options;
}
