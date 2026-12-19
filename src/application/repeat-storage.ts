import type { TFile, Vault } from "obsidian";
import { repeatNotePath } from "../core/repeat-path";
import { validOccurrence } from "../notes/repeat-record";
import { parseRepeatRules, REPEAT_NOTE_TEMPLATE } from "../notes/repeat-rules";

/** Never open an existing file for replacement. */
export async function createRepeatNote(vault: Vault, input: string, confirm: (path: string) => Promise<boolean>) {
  const path = repeatNotePath(input);
  if (!path) throw new Error("Choose a Markdown path inside this vault, such as Planning/TaskTime Repeats.md.");
  const check = () => {
    if (vault.getAbstractFileByPath(path)) throw new Error("That path already exists. Choose the existing note or use a different name.");
  };
  check();
  if (!await confirm(path)) return null;
  check();
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) {
    const folder = parts.slice(0, i).join("/");
    if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
  }
  return vault.create(path, REPEAT_NOTE_TEMPLATE);
}

/** Independent copies can be moved or deleted. Audit only the template records. */
export async function checkRepeatNote(vault: Vault, file: TFile) {
  const rules = parseRepeatRules(await vault.read(file));
  const issues: string[] = [];
  let generated = 0;
  for (const rule of rules) {
    generated += rule.generated.size;
    for (const date of [...rule.generated, ...rule.skipped]) {
      if (!validOccurrence(rule, date)) issues.push("Exception outside the schedule for " + rule.id + " on " + date);
    }
    if (rule.pending) issues.push("Interrupted save for " + rule.id + " on " + rule.pending.date + ". Review recovery.");
  }
  return { rules: rules.length, generated, issues };
}
