import type { Vault } from "obsidian";
import type { NoteWrite } from "./schedule-undo";

/** A rejected process call may already have replaced the file. Never roll
 * back the destination until the original is confirmed intact. */
export async function moveBetweenNotes(vault: Vault, destination: NoteWrite, source: NoteWrite, guard: () => void) {
  const paths = new Map([destination, source].map(({ file }) => [file, file.path]));
  const review = () => new Error("Move interrupted. Check " + source.file.path + " and " + destination.file.path + " before retrying.");
  const checkFile = ({ file }: NoteWrite) => {
    if (file.path !== paths.get(file) || (vault.getFileByPath && vault.getFileByPath(file.path) !== file)) throw review();
  };
  const read = async (write: NoteWrite) => {
    const text = await vault.read(write.file).catch(() => { throw review(); });
    checkFile(write);
    return text;
  };
  const apply = async (write: NoteWrite) => {
    let attempted = false;
    try {
      await vault.process(write.file, latest => {
        guard();
        checkFile(write);
        if (latest !== write.before) throw review();
        attempted = true;
        return write.after;
      });
    } catch (error) {
      const actual = await read(write);
      if (attempted && actual === write.after) return; // Lost acknowledgement.
      if (actual !== write.before) throw review();
      if (write === source) {
        // Source is intact. Only undo our own exact destination write.
        try {
          await vault.process(destination.file, latest => {
            checkFile(destination);
            if (latest !== destination.after) throw review();
            return destination.before;
          });
        } catch { throw review(); }
      }
      throw error;
    }
  };

  await apply(destination);
  if (await read(destination) !== destination.after) throw review();
  await apply(source);
  if (await read(destination) !== destination.after) throw review();
}
