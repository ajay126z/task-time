import { App, Modal, Setting } from "obsidian";

/** Explicit confirmation; Escape, outside click and Cancel all resolve false. */
export function confirmAction(app: App, title: string, message: string, action = "Delete"): Promise<boolean> {
  return new Promise(resolve => {
    class TaskTimeConfirmation extends Modal {
      private approved = false;
      onOpen() {
        this.contentEl.createEl("h3", { text: title });
        this.contentEl.createEl("p", { text: message });
        new Setting(this.contentEl)
          .addButton(button => button.setButtonText("Cancel").onClick(() => this.close()))
          .addButton(button => button.setButtonText(action).setCta().onClick(() => {
            this.approved = true;
            this.close();
          }));
      }
      onClose() { this.contentEl.empty(); resolve(this.approved); }
    }
    new TaskTimeConfirmation(app).open();
  });
}
