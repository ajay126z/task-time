export type OpenTaskLink = (target: string, newLeaf: boolean) => void;
export interface TitlePart { text: string; target?: string }

/** Keep task data intact; render wiki links as text and navigable anchors only. */
export function taskTitleParts(title: string): TitlePart[] {
  const parts: TitlePart[] = [];
  const pattern = /\[\[([^[\]\n]+)\]\]/g;
  let cursor = 0;
  for (const match of title.matchAll(pattern)) {
    const index = match.index;
    const [rawTarget, ...alias] = match[1].split("|");
    const target = rawTarget.trim();
    if (!target) continue;
    if (index > cursor) parts.push({ text: title.slice(cursor, index) });
    parts.push({ target, text: alias.join("|").trim() || target });
    cursor = index + match[0].length;
  }
  if (cursor < title.length) parts.push({ text: title.slice(cursor) });
  return parts;
}

export function readableTitle(title: string) {
  if (!title.includes("[[")) return title;
  return taskTitleParts(title).map(part => part.text).join("");
}

export function renderTaskTitle(parent: HTMLElement, title: string, open?: OpenTaskLink): void {
  if (!open) { parent.textContent = readableTitle(title); return; }
  for (const part of taskTitleParts(title)) {
    if (!part.target) { parent.appendText(part.text); continue; }
    const target = part.target;
    const link = parent.createEl("a", {
      cls: "internal-link tasktime-task-link", text: part.text,
      attr: { href: "#", "data-href": target, title: `Open ${target}`, draggable: "false" },
    });
    link.addEventListener("auxclick", (event) => {
      event.preventDefault(); event.stopPropagation();
      if (event.button === 1) open(target, true);
    });
    link.addEventListener("pointerdown", (event) => event.stopPropagation());
    link.addEventListener("keydown", (event) => event.stopPropagation());
    link.addEventListener("click", (event) => {
      event.preventDefault(); event.stopPropagation();
      open(target, event.metaKey || event.ctrlKey);
    });
  }
}

export function noticeText(message: string, open: OpenTaskLink) {
  if (!message.includes("[[")) return message;
  const fragment = createFragment();
  renderTaskTitle(fragment.createSpan(), message, open);
  return fragment;
}
