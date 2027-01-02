import { expect, it, vi } from "vitest";
import { completeLink, linkQuery, NoteLinkSuggest } from "../src/ui/note-link-suggest";
it("completes the active wiki link without changing surrounding task text or duplicating closing brackets", () => {
  const value = "Plan [[Proj]] #priority/high", query = linkQuery(value, 11)!;
  expect(query.query).toBe("Proj");
  expect(completeLink(value, query, "Projects/Project.md")).toEqual({ value: "Plan [[Projects/Project]] #priority/high", caret: 25 });
  expect(linkQuery("[[Done]] plain", 14)).toBeNull();
  expect(linkQuery("[[Note|Alias", 12)).toBeNull();
  expect(linkQuery("[[Note#Heading", 14)).toBeNull();
  expect(linkQuery("plain", 5)).toBeNull();
  expect(linkQuery("[[One]] then [[", "[[One]] then [[".length)?.query).toBe("");
});
class Node extends EventTarget {
  children: Node[] = []; attrs: Record<string, string> = {}; style: Record<string, string> = {};
  hidden = false; id = ""; value = ""; selectionStart = 0; selectionEnd = 0; textContent = "";
  ownerDocument: any; onpointerdown?: (event: any) => void;
  createDiv(o: any = {}) { const n = new Node(); n.ownerDocument = this.ownerDocument; n.attrs = o.attr ?? {}; n.id = n.attrs.id; n.textContent = o.text ?? ""; this.children.push(n); return n; }
  empty() { this.children = []; } remove = vi.fn(); focus() {} scrollIntoView() {}
  setAttribute(k: string, v: string) { this.attrs[k] = v; } removeAttribute(k: string) { delete this.attrs[k]; }
  setSelectionRange(a: number, b: number) { this.selectionStart = a; this.selectionEnd = b; }
  getBoundingClientRect() { return { left: 20, bottom: 200, width: 300 }; }
}
function setup() {
  const input = new Node(), body = new Node(), win = new EventTarget();
  input.ownerDocument = body.ownerDocument = { body, defaultView: win };
  const change = vi.fn();
  const resolve = vi.fn((file: { path: string }) => file.path.includes("Project") ? file.path.replace(".md", "") : "Other");
  const app = { metadataCache: { fileToLinktext: resolve },
    vault: { getFileByPath: (path: string) => ({ path }), getMarkdownFiles: () => [{ path: "Work/Project.md" }, { path: "Personal/Project.md" }, { path: "Folder/Other.md" }] } };
  const suggest = new NoteLinkSuggest(app as never, input as unknown as HTMLInputElement, change, () => "Daily/Today.md");
  const type = (value: string) => { input.value = value; input.setSelectionRange(value.length, value.length); input.dispatchEvent(new Event("input")); };
  const key = (key: string) => { const e = Object.assign(new Event("keydown", { cancelable: true }), { key }); input.dispatchEvent(e); return e; };
  return { input, body, change, suggest, type, key, resolve, list: body.children[0] };
}
it("filters vault notes, selects by keyboard, updates the draft and cleans up listeners", () => {
  const f = setup(); f.type("Plan [[pro");
  expect(f.list.children.map(n => n.textContent)).toEqual(["Personal/Project", "Work/Project"]);
  expect(f.input.attrs["aria-expanded"]).toBe("true");
  f.key("ArrowDown"); expect(f.key("Enter").defaultPrevented).toBe(true);
  expect(f.resolve).toHaveBeenCalledWith({ path: "Work/Project.md" }, "Daily/Today.md", true);
  expect(f.input.value).toBe("Plan [[Work/Project]]"); expect(f.change).toHaveBeenCalledWith(f.input.value);
  expect(f.list.hidden).toBe(true);
  f.type("[["); expect(f.list.children).toHaveLength(3);
  f.key("Escape"); expect(f.list.hidden).toBe(true);
  f.suggest.destroy(); f.type("[["); expect(f.list.hidden).toBe(true); expect(f.list.remove).toHaveBeenCalledOnce();
});
it("supports clicking a note, leaves unmatched text alone, and dismisses on blur", () => {
  const f = setup(); f.type("[[Work");
  f.list.children[0].onpointerdown!({ preventDefault() {} }); expect(f.input.value).toBe("[[Work/Project]]");
  f.type("[[Other");
  f.list.children[0].onpointerdown!({ pointerType: "touch", preventDefault() {} });
  expect(f.input.value).toBe("[[Other]]");
  f.type("[[missing"); expect(f.list.hidden).toBe(true); expect(f.input.value).toBe("[[missing");
  f.type("[["); f.input.dispatchEvent(new Event("blur")); expect(f.list.hidden).toBe(true);
  f.suggest.destroy();
});
