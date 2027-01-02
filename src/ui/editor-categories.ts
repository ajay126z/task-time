import { mobileUI, pinSearch } from "./mobile";
import { addCategoryIcon } from "./category-icon";
import { setIcon } from "obsidian";
import type { ActivityColor } from "../core/types";
import { activityColor, categoryLabel, categoryTree, compactBlockTitle, quickCategories, withCategory } from "../domain/activity-colors";
/** Infer a generated title on reopen only for the exact label + tag saved in Markdown. */
export function editorCategoryTitle(initial: string, rules: ActivityColor[]) {
  const match = activityColor(initial, rules);
  const label = match ? categoryLabel(match) : "";
  const initialName = match && initial.trim() === match.tag ? label + " " + match.tag : initial;
  let generated = match && initialName.trim() === label + " " + match.tag ? label : "";
  return {
    initialName,
    typed() { generated = ""; },
    choose(name: string, tag: string) {
      const rule = rules.find(item => item.tag === tag);
      const base = generated && name.startsWith(generated + " ") ? name.slice(generated.length).trimStart() : name;
      const tagged = withCategory(base, tag, rules);
      const title = compactBlockTitle(tagged.replace(/(?:^|\s)\^[\w-]+$/, ""));
      generated = rule && !title ? categoryLabel(rule) : "";
      return generated ? generated + " " + tagged : tagged;
    },
  };
}

export function categoryShortcuts(rules: ActivityColor[], order: string[], hidden: string[]) {
  return quickCategories(rules, order, hidden).slice(0, 3);
}

export function renderCategories(editor: HTMLElement, rules: ActivityColor[], shortcuts: ActivityColor[], choose: (tag: string) => void) {
  const section = editor.createEl("details", { cls: "tasktime-editor-section tasktime-editor-category" });
  section.open = true;
  const summary = section.createEl("summary", { text: "Category" }).createSpan();
  const host = section.createDiv({ cls: "tasktime-editor-details" });
  const trigger = host.createEl("button", { cls: "tasktime-category-trigger", type: "button",
    attr: { "aria-expanded": "false" } });
  if (!shortcuts.length) trigger.addClass("is-wide");
  const dot = trigger.createSpan({ cls: "tasktime-category-dot", attr: { "aria-hidden": "true" } });
  const label = trigger.createSpan();
  setIcon(trigger.createSpan(), "chevron-down");
  const groups = categoryTree(rules);
  const parents = new Map(groups.map(({ rule, ancestors }) => [rule, ancestors] as const));
  const path = (rule: ActivityColor) => [...parents.get(rule) ?? [], rule].map(categoryLabel).join(" › ");
  const list = shortcuts.length ? host.createDiv({ cls: "tasktime-category-shortcuts", attr: { role: "group", "aria-label": "Quick Add shortcuts" } }) : undefined;
  const buttons = list ? shortcuts.map(rule => {
    const button = list.createEl("button", { text: categoryLabel(rule), attr: { type: "button", title: rule.tag } });
    button.setAttribute("aria-label", path(rule));
    addCategoryIcon(button, rule.icon);
    button.style.setProperty("--tt-tint", rule.color);
    button.onclick = () => choose(button.getAttribute("aria-pressed") === "true" ? "" : rule.tag);
    return { button, rule };
  }) : [];
  let selected: ActivityColor | undefined;
  const sheet = () => host.closest?.(".tasktime-sheet-host");
  let panel: HTMLElement | undefined;
  const close = () => {
    sheet()?.removeClass("tasktime-category-open");
    panel?.remove();
    panel = undefined;
    trigger.setAttribute("aria-expanded", "false");
  };
  section.ontoggle = () => { if (!section.open) close(); };
  const expanded = new Set<ActivityColor>();
  trigger.onclick = () => {
    if (panel) return close();
    trigger.setAttribute("aria-expanded", "true");
    const picker = host.createDiv({ cls: "tasktime-category-options" });
    panel = picker;
    sheet()?.addClass("tasktime-category-open");
    const search = picker.createEl("input", { type: "search", placeholder: "Find category",
      attr: { "aria-label": "Find category" } });
    const results = picker.createDiv({ cls: "tasktime-category-results" });
    const empty = picker.createDiv({ cls: "tasktime-hint", text: "No matching categories", attr: { role: "status" } });
    const option = (rule?: ActivityColor, container = results) => {
      const name = rule ? path(rule) : "None";
      const button = container.createEl("button", { type: "button", attr: {
        "aria-label": name, "aria-pressed": String(selected === rule), title: rule?.tag ?? "Clear category",
      } });
      if (rule) {
        button.style.setProperty("--tt-tint", rule.color);
        button.toggleClass("is-child", !!parents.get(rule)?.length);
        if (!addCategoryIcon(button, rule.icon)) button.createSpan({ cls: "tasktime-category-dot" });
      } else setIcon(button.createSpan(), "circle-slash");
      button.createSpan({ text: rule ? categoryLabel(rule) : name });
      if (selected === rule) setIcon(button.createSpan({ cls: "tasktime-category-check" }), "check");
      button.onclick = () => {
        close();
        choose(rule?.tag ?? "");
        trigger.focus({ preventScroll: true });
      };
      return button;
    };
    const none = option();
    const searching = new Set<ActivityColor>();
    const rows = groups.map(({ rule, children, ancestors }) => {
      const row = children.length || !ancestors.length ? results.createDiv({ cls: "tasktime-category-parent" }) : undefined;
      const fold = children.length ? row?.createEl("button", { type: "button", cls: "tasktime-category-disclosure",
        attr: { "aria-label": "Subcategories of " + categoryLabel(rule) } }) : undefined;
      const button = option(rule, row);
      const host = row ?? button;
      host.style.setProperty("--tt-level", String(ancestors.length));
      if (fold) {
        setIcon(fold, "chevron-right");
        fold.onclick = () => {
          const open = search.value.trim() ? searching : expanded;
          if (open.has(rule)) open.delete(rule);
          else open.add(rule);
          refresh();
        };
      }
      return { rule, ancestors, host, fold, text: (path(rule) + " " + rule.tag).toLowerCase() };
    });
    function refresh() {
      const query = search.value.trim().toLowerCase();
      const open = query ? searching : expanded;
      none.hidden = !!query;
      const found = new Set<ActivityColor>();
      for (const row of rows) {
        if (!row.text.includes(query)) continue;
        found.add(row.rule);
        for (const parent of row.ancestors) found.add(parent);
      }
      for (const { host, fold, rule, ancestors } of rows) {
        host.hidden = !found.has(rule) || ancestors.some(parent => !open.has(parent));
        fold?.setAttribute("aria-expanded", String(open.has(rule)));
      }
      empty.hidden = !query || found.size > 0;
    }
    refresh();
    search.oninput = () => {
      for (const { rule } of rows) searching.add(rule);
      refresh();
      results.scrollTop = 0;
    };
    picker.onkeydown = e => {
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const options = [search, ...Array.from(results.querySelectorAll<HTMLButtonElement>("button:not([hidden])")).filter(button => !button.closest("[hidden]"))];
      const index = options.findIndex(el => el === e.target);
      options[index + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
    };
    if (mobileUI(host.ownerDocument)) {
      const form = host.closest<HTMLElement>(".tasktime-editor");
      if (form) pinSearch(form, picker, search);
      results.prepend(empty);
    } else search.focus({ preventScroll: true });
    picker.scrollIntoView({ block: "nearest" });
    results.querySelector<HTMLElement>('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
  };
  host.addEventListener("focusout", e => {
    if (panel && e.relatedTarget && !host.contains(e.relatedTarget as Node)) close();
  });
  return (name: string) => {
    close();
    const match = activityColor(name, rules);
    if (match && match !== selected) {
      for (const parent of parents.get(match) ?? []) expanded.add(parent);
    }
    selected = match;
    summary.setText(selected ? " · " + path(selected) : " · None");
    trigger.value = selected?.tag ?? "";
    trigger.title = selected ? path(selected) : "Choose a category";
    label.setText(selected ? path(selected) : "None");
    dot.style.setProperty("--tt-tint", selected?.color ?? "var(--text-faint)");
    for (const { rule, button } of buttons) button.setAttribute("aria-pressed", String(rule === selected));
  };
}
