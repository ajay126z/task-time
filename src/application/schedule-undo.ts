import type { TFile, Vault } from "obsidian";

export interface NoteWrite { file: TFile; before: string; after: string }

/** One volatile transaction. Reverse writes in order so the source is restored first.
 * A projected occurrence visits its rules note twice through the pending state. */
export class ScheduleUndo {
  private readonly writes;
  constructor(writes: NoteWrite[], readonly dates: string[], readonly signature: string) {
    this.writes = writes.map(write => ({ ...write, path: write.file.path })).reverse();
  }

  async restore(vault: Vault, current: () => boolean) {
    const check = (write: typeof this.writes[number], text: string) => {
      if (!current() || write.file.path !== write.path || text !== write.after ||
        (vault.getFileByPath && vault.getFileByPath(write.path) !== write.file)) {
        throw new Error("Undo stopped because a note or its settings changed. Check the schedule.");
      }
    };
    const seen = new Set<string>();
    for (const write of this.writes) {
      if (!seen.has(write.path)) check(write, await vault.read(write.file));
      seen.add(write.path);
    }
    const applied: typeof this.writes = [];
    try {
      for (const write of this.writes) {
        await vault.process(write.file, latest => {
          check(write, latest);
          return write.before;
        });
        applied.push(write);
      }
    } catch (error) {
      // A provider may have applied the failed write. Never remove a restored source
      // unless the destination is confirmed intact.
      const failed = this.writes[applied.length];
      if (applied.length && await vault.read(failed.file) !== failed.after) {
        throw new Error("Undo interrupted. Review the affected notes before retrying.");
      }
      for (const write of applied.reverse()) {
        await vault.process(write.file, latest => {
          if (write.file.path !== write.path || latest !== write.before) throw new Error("Undo interrupted. Review both notes.");
          return write.after;
        });
      }
      throw error;
    }
  }
}
