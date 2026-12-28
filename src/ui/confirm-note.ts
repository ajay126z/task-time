import { App, Modal, Setting } from "obsidian";

/** Resolve false on Cancel, Escape or closing the dialog. */
export function confirmDailyNoteCreation(app: App, date: string, journal?: string, kind: "daily" | "weekly" = "daily"): Promise<boolean> {
  return new Promise((resolve) => {
    class CreateDailyNoteModal extends Modal {
      private approved = false;
      onOpen() {
        this.contentEl.addClass("tasktime-dialog");
        this.contentEl.createEl("h3", { text: `Create ${kind} note?` });
        this.contentEl.createEl("p", { text: journal
          ? `There is no ${kind} note for ${date} in “${journal}”. Create it before saving this task?`
          : `There is no ${kind} note for ${date}. Create it before saving this task?` });
        new Setting(this.contentEl)
          .addButton((button) => button.setButtonText("Cancel").onClick(() => this.close()))
          .addButton((button) => button.setButtonText("Create note and continue").setCta().onClick(() => {
            this.approved = true; this.close();
          }));
      }
      onClose() { this.contentEl.empty(); resolve(this.approved); }
    }
    new CreateDailyNoteModal(app).open();
  });
}
