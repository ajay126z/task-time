import { type App, type TAbstractFile, TFile } from "obsidian";
import type { TaskTimeData } from "../core/types";
import { dateKey } from "../domain/plan";
import { dateOfNote } from "../integrations/daily";
import type { TaskService } from "./task-service";

// Only observe creations after layout readiness. Manual creation often starts
// with an untitled file, followed by a rename once the user enters the date.
export class FutureRepeats {
  private recent = new WeakMap<TFile, { at: number; active: () => boolean }>();
  private timers = new Map<TFile, number>();
  private stopped = false;

  constructor(private app: App, private data: () => TaskTimeData,
    private tasks: Pick<TaskService, "generateDay">, private report: (error: unknown) => void) {}

  created(file: TAbstractFile) {
    const { repeatsEnabled, generateFutureRepeats, repeatNotePath, noteSource, journalName, noteHeading } = this.data();
    if (!repeatsEnabled || !generateFutureRepeats || !repeatNotePath || !(file instanceof TFile) || file.extension !== "md") return;
    const active = () => {
      const data = this.data();
      return !this.stopped && data.repeatsEnabled && data.generateFutureRepeats &&
        data.repeatNotePath === repeatNotePath && data.noteSource === noteSource &&
        data.journalName === journalName && data.noteHeading === noteHeading;
    };
    this.recent.set(file, { at: Date.now(), active });
    this.schedule(file);
  }

  schedule(note: TAbstractFile) {
    if (!(note instanceof TFile)) return;
    const entry = this.recent.get(note);
    if (!entry || Date.now() - entry.at > 60000) return;
    window.clearTimeout(this.timers.get(note));
    // Let the provider finish applying its template and indexing the new file.
    this.timers.set(note, window.setTimeout(() => {
      this.timers.delete(note);
      void this.fill(note, entry.active).catch(this.report);
    }, 1000));
  }

  private async fill(file: TFile, active: () => boolean) {
    const path = file.path;
    const current = () => active() && file.path === path && this.app.vault.getFileByPath(path) === file;
    if (!current() || path === this.data().repeatNotePath) return;
    const { noteSource, journalName } = this.data();
    const day = await dateOfNote(file, { app: this.app, noteSource, journalName });
    if (!day || !current()) return;
    this.recent.delete(file);
    if (day > dateKey(new Date())) {
      await this.tasks.generateDay(day, true, () => current() && day > dateKey(new Date()), file);
    }
  }

  stop() {
    this.stopped = true;
    for (const timer of this.timers.values()) window.clearTimeout(timer);
    this.timers.clear();
  }
}
