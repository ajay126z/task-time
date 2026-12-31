import type { Vault } from "obsidian";

// Obsidian exposes these editor preferences at runtime, outside the public Vault types.
export function editorIndent(vault: Vault) {
  const config = vault as Vault & { getConfig?: (key: string) => unknown };
  const size = config?.getConfig?.("tabSize");
  const width = typeof size === "number" && Number.isInteger(size) && size >= 2 && size <= 16 ? size : 4;
  return { width, unit: config?.getConfig?.("useTab") === true ? "\t" : " ".repeat(width) };
}
